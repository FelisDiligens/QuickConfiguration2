import {
  type DownloadSource,
  type NexusModsDownloadLink,
  type NexusModsModFileInfo,
  type NexusModsModFiles,
} from "@/commands/bindings";
import { type AnyError } from "@/commands/errors";
import NexusMods from "@/commands/nexusmods";
import { errorModal, loadingModal } from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import { downloadService } from "@/services/downloads";
import { useModsStore } from "@/stores/mods";
import { useNexusModsStore } from "@/stores/nexusmods";
import { useSettingsStore } from "@/stores/settings";
import { canUserDownloadDirectly, parseNexusModsUrl } from "@/utils/nexusmods";
import { open } from "@tauri-apps/plugin-shell";
import { t } from "i18next";
import {
  checkApiKey,
  loadApiKey,
  loadNexusModsAccount,
} from "./nexusModsAccount";

let downloadPending = false;

/** @returns whether a mod download flow is currently waiting for the user or the API. */
export function isDownloadPending() {
  return downloadPending;
}

const openFilesPageInBrowser = async (
  gameDomain: string,
  gameScopedId: number,
) => {
  const filesUrl = `https://www.nexusmods.com/${gameDomain}/mods/${gameScopedId}?tab=files`;
  addToast({
    title: t("mods.modOrderTab.toasts.openingFilesPage"),
    text: filesUrl,
    variant: "secondary",
  });
  await open(filesUrl);
};

/**
 * Chooses a CDN link to download from: the preferred CDN from the settings if it
 * matches, a single link directly, or a queued user intervention otherwise.
 * When the user picks a link, the choice is saved as the new preferred CDN.
 * Returns `undefined` when the user cancelled.
 */
async function chooseCdnLink(
  cdnLinks: NexusModsDownloadLink[],
  downloadId: string,
): Promise<NexusModsDownloadLink | undefined> {
  const preferred =
    useSettingsStore.getState().modManager.preferredCdnSelection;
  const preferredLink = preferred
    ? cdnLinks.find((link) => link.shortName === preferred)
    : undefined;
  if (preferredLink) return preferredLink;
  if (cdnLinks.length === 1) return cdnLinks[0];

  const choice = await downloadService.enqueueIntervention(downloadId, {
    type: "pick-cdn",
    links: cdnLinks,
  });
  if (!choice) return undefined;
  useSettingsStore.getState().setModManagerSettings((settings) => ({
    ...settings,
    preferredCdnSelection: choice.shortName,
  }));
  return choice;
}

/**
 * Fetches the mod file info for `fileId` from the given mod files and stores it in the
 * NexusMods store, keyed by that file ID (persisted to mods.json). The downloads tab
 * looks downloads up by their source file ID and the installation modal prefills
 * title/version from it.
 */
async function storeModfileInfo(
  gameDomain: string,
  gameScopedId: number,
  fileId: number,
  modFiles: NexusModsModFiles,
): Promise<NexusModsModFileInfo> {
  const modfile = await NexusMods.api.getModFileInfoFromModFiles(
    gameDomain,
    gameScopedId,
    fileId,
    modFiles,
  );
  useNexusModsStore.getState().addOrUpdateModfile(modfile);
  return modfile;
}

export async function requestDownloadLinks(nxmLink: string) {
  if (!(await checkApiKey())) return;
  downloadPending = true;

  const loadingModalState = loadingModal();
  try {
    const apiKey = useNexusModsStore.getState().apiKey;
    if (!apiKey) throw new Error("API key not set");

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.requestingCdnLinks"),
    });

    const resp = await NexusMods.extractDetailsFromNxmUrl(nxmLink);
    const source: DownloadSource = {
      nexusMods: {
        gameDomain: resp.gameDomain,
        gameScopedId: resp.gameScopedId,
        fileId: resp.fileId,
      },
    };

    // Store the linked file's info keyed by its file ID. Non-fatal: the download
    // should proceed even if this fails.
    let fileName: string | undefined = undefined;
    try {
      loadingModalState.update({
        label: t("mods.modOrderTab.progress.listingModFiles"),
      });
      const modFiles = await NexusMods.api.listModFiles(
        apiKey,
        resp.gameDomain,
        resp.gameScopedId,
        null,
      );
      const modfile = await storeModfileInfo(
        resp.gameDomain,
        resp.gameScopedId,
        resp.fileId,
        modFiles,
      );
      fileName = modfile.name;
    } catch (error) {
      console.warn("Couldn't retrieve mod file info for nxm link:", error);
    }

    const cdnLinks = await NexusMods.api.nxmRequestDownloadLinks(
      apiKey,
      nxmLink,
    );

    await loadingModalState.close();
    if (!cdnLinks || cdnLinks.length == 0) {
      throw new Error("Didn't get any CDN links from API");
    }

    const downloadId = crypto.randomUUID();
    const cdnLink = await chooseCdnLink(cdnLinks, downloadId);
    if (!cdnLink) return; // Cancelled: no download, no toast.

    downloadService.startDownload({
      id: downloadId,
      url: cdnLink.uri,
      source,
      fileName,
    });
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    downloadPending = false;
    await loadingModalState.close();
  }
}

export async function updateMod(modKey: string) {
  if (downloadPending) return;
  downloadPending = true;

  const loadingModalState = loadingModal();
  try {
    // Fail if mod is not found or has no valid URL:

    const mod = useModsStore.getState().getMod(modKey);
    if (!mod) throw new Error(t("mods.modOrderTab.progress.modNotFound"));

    const parsed = parseNexusModsUrl(mod.url);
    if (!parsed) throw new Error(`Couldn't extract IDs from URL: '${mod.url}'`);
    const { gameDomain, gameScopedId } = parsed;

    let modfile = useNexusModsStore.getState().modfiles.get(mod);
    let latestFileId = modfile?.latestFile?.fileId;

    // Open the browser if the user is not logged in, has no account info available, or is not a premium subscriber:

    const apiKey = await loadApiKey();
    const account = await loadNexusModsAccount();
    if (!apiKey || !account || !canUserDownloadDirectly(account)) {
      await openFilesPageInBrowser(gameDomain, gameScopedId);
      return;
    }

    // Determine next file ID either by consulting API or asking the user:

    let modFiles: NexusModsModFiles | undefined = undefined;
    const fetchModFiles = async (): Promise<NexusModsModFiles> => {
      if (modFiles) return modFiles;
      const listingModalState = loadingModal();
      try {
        listingModalState.open({
          label: t("mods.modOrderTab.progress.listingModFiles"),
        });
        modFiles = await NexusMods.api.listModFiles(
          apiKey,
          gameDomain,
          gameScopedId,
          null,
        );
        return modFiles;
      } finally {
        await listingModalState.close();
      }
    };

    if (mod.nexusFileId != null && modfile?.fileId !== mod.nexusFileId) {
      console.log(
        `Tracked file ID ${mod.nexusFileId} doesn't match the cached mod file info, fetching fresh mod files from the API`,
      );
      const freshModfile = await NexusMods.api.getModFileInfoFromModFiles(
        gameDomain,
        gameScopedId,
        mod.nexusFileId,
        await fetchModFiles(),
      );
      useNexusModsStore.getState().addOrUpdateModfile(freshModfile);
      modfile = useNexusModsStore.getState().modfiles.get(mod);
      latestFileId = modfile?.latestFile?.fileId;
    }

    const downloadId = crypto.randomUUID();
    let fileName: string | undefined = undefined;
    if (
      mod.nexusFileId == null ||
      modfile?.fileId !== mod.nexusFileId ||
      latestFileId == null
    ) {
      console.log(
        `Couldn't determine latest file of mod '${mod.title}' (nexusFileId: ${mod.nexusFileId}), asking the user which file to download instead`,
      );
      const file = await downloadService.enqueueIntervention(downloadId, {
        type: "pick-file",
        modTitle: mod.title,
        modFiles: await fetchModFiles(),
      });
      if (!file) return; // Cancelled: no download, no toast.
      latestFileId = file.fileId;
      fileName = file.name;
    }

    // Store the new file's info keyed by the new file ID (persisted to mods.json):
    // the downloads tab looks downloads up by their source file ID and the
    // installation modal prefills title/version from it:
    const newModfile = await storeModfileInfo(
      gameDomain,
      gameScopedId,
      latestFileId,
      await fetchModFiles(),
    );
    fileName ??= newModfile.name;

    // Request CDN links for the new mod file:

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.requestingCdnLinks"),
    });

    const source: DownloadSource = {
      nexusMods: {
        gameDomain,
        gameScopedId,
        fileId: latestFileId,
      },
    };

    const cdnLinks = await NexusMods.api.requestDownloadLinks(
      apiKey,
      gameDomain,
      String(gameScopedId),
      latestFileId,
    );

    await loadingModalState.close();
    if (!cdnLinks || cdnLinks.length == 0) {
      throw new Error("Didn't get any CDN links from API");
    }

    const cdnLink = await chooseCdnLink(cdnLinks, downloadId);
    if (!cdnLink) return; // Cancelled: no download, no toast.

    downloadService.startDownload({
      id: downloadId,
      url: cdnLink.uri,
      source,
      fileName,
      modKey: mod.key,
    });
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    downloadPending = false;
    await loadingModalState.close();
  }
}
