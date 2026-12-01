import {
  type DownloadSource,
  type NexusModsDownloadLink,
  type NexusModsModFiles,
} from "@/commands/bindings";
import { type AnyError } from "@/commands/errors";
import NexusMods from "@/commands/nexusmods";
import { errorModal, loadingModal } from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import { downloadService } from "@/services/downloads";
import { useModsStore } from "@/stores/mods";
import {
  nexusmodsStoreAccountSync,
  useNexusModsStore,
} from "@/stores/nexusmods";
import { useSettingsStore } from "@/stores/settings";
import { canUserDownloadDirectly, parseNexusModsUrl } from "@/utils/nexusmods";
import { open } from "@tauri-apps/plugin-shell";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

export function useModDownloadModals(options: { onNotLoggedIn?: () => void }) {
  const { t } = useTranslation();
  const isPendingRef = useRef(false);

  async function loadApiKey() {
    // Is API key loaded?
    const apiKey = useNexusModsStore.getState().apiKey;
    if (apiKey) return apiKey;

    // If not, load account info:
    await nexusmodsStoreAccountSync.load();

    // Is the API key loaded now?
    const currentApiKey = useNexusModsStore.getState().apiKey;
    if (currentApiKey) return currentApiKey;

    return undefined;
  }

  async function checkApiKey() {
    // Get API key from store or load from file:
    const apiKey = await loadApiKey();
    if (apiKey) return true;

    // If we got no API key, show a message to the user that they have to login:
    if (options.onNotLoggedIn) options.onNotLoggedIn();
    return false;
  }

  async function loadNexusModsAccount() {
    let account = useNexusModsStore.getState().getAccountInfo();
    if (!account) {
      await nexusmodsStoreAccountSync.load();
      account = useNexusModsStore.getState().getAccountInfo();
    }
    return account;
  }

  const openFilesPageInBrowser = async (
    gameDomain: string,
    gameScopedId: number,
  ) => {
    const filesUrl = `https://www.nexusmods.com/${gameDomain}/mods/${gameScopedId}?tab=files`;
    addToast(
      t("mods.modOrderTab.toasts.openingFilesPage"),
      filesUrl,
      "secondary",
    );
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

  const requestDownloadLinks = async (nxmLink: string) => {
    if (!(await checkApiKey())) return;
    isPendingRef.current = true;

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
      });
    } catch (error) {
      console.error(error);
      void errorModal({ reason: error as AnyError });
    } finally {
      isPendingRef.current = false;
      await loadingModalState.close();
    }
  };

  const updateMod = async (modKey: string) => {
    if (isPendingRef.current) return;
    isPendingRef.current = true;

    const loadingModalState = loadingModal();
    try {
      // Fail if mod is not found or has no valid URL:

      const mod = useModsStore.getState().getMod(modKey);
      if (!mod) throw new Error(t("mods.modOrderTab.progress.modNotFound"));

      const parsed = parseNexusModsUrl(mod.url);
      if (!parsed)
        throw new Error(`Couldn't extract IDs from URL: '${mod.url}'`);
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
      isPendingRef.current = false;
      await loadingModalState.close();
    }
  };

  return {
    requestDownloadLinks,
    updateMod,
    isPendingRef,
  };
}
