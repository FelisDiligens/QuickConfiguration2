import {
  commands,
  type Download,
  type DownloadProgress,
  type Downloads as DownloadsData,
  type DownloadSource,
  events,
  type NexusModsDownloadLink,
  type NexusModsModFile,
  type NexusModsModFiles,
} from "@/commands/bindings";
import Downloads from "@/commands/downloads";
import {
  type AnyError,
  commandErrorIsDownloadError,
  commandErrorToString,
} from "@/commands/errors";
import ChooseCDNLinkModal from "@/components/modals/mods/modDownload/ChooseCDNLinkModal";
import PickModFileModal from "@/components/modals/mods/modDownload/PickModFileModal";
import { openModal } from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import { useModalStore } from "@/stores/modals";
import { useSettingsStore } from "@/stores/settings";
import { t } from "i18next";

/** User interaction a download is waiting for (queued FIFO). */
export type DownloadIntervention =
  | { type: "pick-file"; modTitle: string; modFiles: NexusModsModFiles }
  | { type: "pick-cdn"; links: NexusModsDownloadLink[] };

type InterventionChoice = NexusModsDownloadLink | NexusModsModFile;

/** Whether the error is the Rust side reporting that the download was canceled. */
function isDownloadCanceled(error: AnyError): boolean {
  return commandErrorIsDownloadError(error) && error.variant === "Canceled";
}

interface InterventionRequest {
  requestId: string;
  downloadId: string;
  intervention: DownloadIntervention;
}

/** An in-memory download that is currently running or waiting for user intervention. */
export interface OngoingDownload {
  id: string;
  url: string;
  fileName?: string | undefined;
  source?: DownloadSource | undefined;
  modKey?: string | undefined;
  startedAt: number;
  progress?: DownloadProgress | undefined;
  waitingForIntervention?: boolean | undefined;
  error?: AnyError;
}

export interface DownloadsSnapshot {
  downloads: Download[];
  ongoing: OngoingDownload[];
}

/** Opens the modals that ask the user which CDN server or which mod file to download. */
export const downloadModals = {
  chooseCdnLink: (links: NexusModsDownloadLink[]) =>
    openModal(ChooseCDNLinkModal, { links }),
  chooseModFileToDownload: (modTitle: string, modFiles: NexusModsModFiles) =>
    openModal(PickModFileModal, { modTitle, modFiles }),
};

class DownloadService {
  private downloads: Download[] = [];
  private ongoing: OngoingDownload[] = [];
  private interventionQueue: InterventionRequest[] = [];
  private interventionResolvers = new Map<
    string,
    (choice: InterventionChoice | undefined) => void
  >();
  private activeRequest: InterventionRequest | null = null;
  private processingIntervention = false;
  private snapshot: DownloadsSnapshot = { downloads: [], ongoing: [] };
  private listeners = new Set<() => void>();

  constructor() {
    void this.load();
    void events.downloadProgress.listen((event) =>
      this.onProgress(event.payload),
    );
    void events.downloadsChanged.listen((event) => {
      this.setState({ downloads: event.payload.downloads });
    });
    useModalStore.subscribe((state, prevState) => {
      if (state.stack.length < prevState.stack.length) void this.processQueue();
    });
  }

  public subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): DownloadsSnapshot => this.snapshot;

  public getDownloads() {
    return this.downloads;
  }

  public getOngoingDownloads() {
    return this.ongoing;
  }

  private emit() {
    this.listeners.forEach((listener) => listener());
  }

  private setState(partial: Partial<DownloadsSnapshot>) {
    this.downloads = partial.downloads ?? this.downloads;
    this.ongoing = partial.ongoing ?? this.ongoing;
    this.snapshot = { downloads: this.downloads, ongoing: this.ongoing };
    this.emit();
  }

  private async load() {
    try {
      const downloads: DownloadsData = await Downloads.getDownloads();
      this.setState({ downloads: downloads.downloads });
    } catch (error) {
      console.error(
        "Couldn't load downloads:",
        commandErrorToString(error as AnyError),
      );
    }
  }

  private onProgress(progress: DownloadProgress) {
    if (!this.ongoing.some((d) => d.id === progress.id)) return;
    this.setState({
      ongoing: this.ongoing.map((d) =>
        d.id === progress.id ? { ...d, progress } : d,
      ),
    });
  }

  /**
   * Starts a background download and returns its unique ID.
   * Progress is tracked through `download-progress` events with that ID; on completion
   * the downloaded file is committed to downloads.json via `downloads_add_download`.
   */
  public startDownload(init: {
    url: string;
    source?: DownloadSource;
    fileName?: string;
    id?: string;
    modKey?: string;
  }): string {
    const id = init.id ?? crypto.randomUUID();
    const ongoing: OngoingDownload = {
      id,
      url: init.url,
      fileName: init.fileName,
      source: init.source,
      modKey: init.modKey,
      startedAt: Date.now(),
    };
    this.setState({ ongoing: [ongoing, ...this.ongoing] });
    addToast({
      title: t("mods.downloadsTab.toasts.downloadStarted"),
      text: init.fileName ?? init.url,
      variant: "secondary",
    });
    void this.runDownload(ongoing);
    return id;
  }

  private async runDownload(download: OngoingDownload) {
    try {
      const downloadPath = useSettingsStore.getState().modManager.downloadPath;
      if (!downloadPath) throw new Error("Download path not set");
      const filePath = await commands.downloadWithProgress(
        download.url,
        downloadPath,
        download.id,
      );
      await Downloads.addDownload(
        download.id,
        filePath,
        download.source ?? null,
        download.modKey ?? null,
      );
      addToast({
        title: t("mods.downloadsTab.toasts.downloadCompleted"),
        text: download.fileName ?? filePath,
        variant: "success",
      });
      this.setState({
        ongoing: this.ongoing.filter((d) => d.id !== download.id),
      });
    } catch (error) {
      if (isDownloadCanceled(error as AnyError)) {
        console.log(`Download ${download.id} canceled`);
        addToast({
          title: t("mods.downloadsTab.toasts.downloadCanceled"),
          text: download.fileName ?? download.url,
          variant: "secondary",
        });
        this.setState({
          ongoing: this.ongoing.filter((d) => d.id !== download.id),
        });
        return;
      }
      console.error(
        `Download ${download.id} failed:`,
        commandErrorToString(error as AnyError),
      );
      addToast({
        title: t("mods.downloadsTab.toasts.downloadFailed"),
        text: commandErrorToString(error as AnyError),
        variant: "danger",
      });
      this.setState({
        ongoing: this.ongoing.map((d) =>
          d.id === download.id ? { ...d, error: error as AnyError } : d,
        ),
      });
    }
  }

  /**
   * Queues a user intervention (pick a CDN server or a mod file) for a download.
   * Interventions are processed FIFO and only one modal is open at a time.
   * @returns a promise resolving with the user's choice, or `undefined` when cancelled
   */
  public enqueueIntervention(
    downloadId: string,
    intervention: { type: "pick-cdn"; links: NexusModsDownloadLink[] },
  ): Promise<NexusModsDownloadLink | undefined>;
  public enqueueIntervention(
    downloadId: string,
    intervention: {
      type: "pick-file";
      modTitle: string;
      modFiles: NexusModsModFiles;
    },
  ): Promise<NexusModsModFile | undefined>;
  public enqueueIntervention(
    downloadId: string,
    intervention: DownloadIntervention,
  ): Promise<InterventionChoice | undefined> {
    const requestId = crypto.randomUUID();
    const promise = new Promise<InterventionChoice | undefined>((resolve) => {
      this.interventionResolvers.set(requestId, resolve);
    });
    this.interventionQueue.push({ requestId, downloadId, intervention });
    this.setState({
      ongoing: this.ongoing.map((d) =>
        d.id === downloadId ? { ...d, waitingForIntervention: true } : d,
      ),
    });
    void this.processQueue();
    return promise;
  }

  /**
   * Cancels an ongoing download: notifies the Rust side via a "download-abort" event
   * (which stops the in-flight download and deletes the partial file) and drops the
   * download locally, e.g. when its intervention was cancelled.
   */
  public cancelDownload(id: string) {
    Downloads.events.downloadAbort.emit({ id }).catch(console.error);
    const cancelled = this.interventionQueue.filter(
      (request) => request.downloadId === id,
    );
    this.interventionQueue = this.interventionQueue.filter(
      (request) => request.downloadId !== id,
    );
    if (this.activeRequest?.downloadId === id)
      cancelled.push(this.activeRequest);
    cancelled.forEach((request) => {
      this.interventionResolvers.get(request.requestId)?.(undefined);
      this.interventionResolvers.delete(request.requestId);
    });
    this.setState({ ongoing: this.ongoing.filter((d) => d.id !== id) });
  }

  private async processQueue() {
    if (this.processingIntervention) return;
    const request = this.interventionQueue.at(0);
    if (!request || useModalStore.getState().isAnyOpen()) return;
    this.processingIntervention = true;
    this.interventionQueue.shift();
    this.activeRequest = request;
    try {
      let choice: InterventionChoice | undefined;
      switch (request.intervention.type) {
        case "pick-cdn":
          choice = await downloadModals.chooseCdnLink(
            request.intervention.links,
          );
          break;
        case "pick-file":
          choice = await downloadModals.chooseModFileToDownload(
            request.intervention.modTitle,
            request.intervention.modFiles,
          );
          break;
      }
      this.interventionResolvers.get(request.requestId)?.(choice);
      this.interventionResolvers.delete(request.requestId);
      this.setState({
        ongoing: this.ongoing.map((d) =>
          d.id === request.downloadId
            ? { ...d, waitingForIntervention: false }
            : d,
        ),
      });
    } finally {
      this.activeRequest = null;
      this.processingIntervention = false;
      void this.processQueue();
    }
  }
}

export const downloadService = new DownloadService();
