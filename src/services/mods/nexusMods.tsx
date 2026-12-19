import { AnyError } from "@/commands/errors";
import NexusMods from "@/commands/nexusmods";
import OutdatedModsModal from "@/components/modals/mods/nexusMods/OutdatedModsModal";
import TrackModFileModal from "@/components/modals/mods/nexusMods/TrackModFileModal";
import type {
  OutdatedMod,
  TrackModFileState,
} from "@/components/modals/mods/nexusMods/types";
import { errorModal, loadingModal, openModal } from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import * as nexusmodsApi from "@/services/nexusmods";
import { useModsStore } from "@/stores/mods";
import { useNexusModsStore } from "@/stores/nexusmods";
import { parseNexusModsUrl } from "@/utils/nexusmods";
import { t } from "i18next";
import { checkApiKey } from "./nexusModsAccount";

export async function retrieveModInfo(key: string) {
  if (!(await checkApiKey())) return;

  const loadingModalState = loadingModal();
  try {
    const mod = useModsStore.getState().getMod(key);
    if (!mod) throw new Error(t("mods.modOrderTab.progress.modNotFound"));

    const apiKey = useNexusModsStore.getState().apiKey;
    if (!apiKey) throw new Error("API key is not set");

    const ids = parseNexusModsUrl(mod.url);
    if (!ids) throw new Error("URL could not be parsed");

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.retrievingModInfo"),
    });

    console.log("Retrieving mod info for", mod.url);
    await nexusmodsApi.retrieveModinfo(
      apiKey,
      ids.gameDomain,
      ids.gameScopedId,
      mod.nexusFileId,
    );

    addToast({
      title: t("mods.modOrderTab.toasts.infoRetrieved"),
      variant: "success",
    });
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}

export async function endorse(key: string) {
  if (!(await checkApiKey())) return;

  const loadingModalState = loadingModal();
  try {
    const mod = useModsStore.getState().getMod(key);
    if (!mod) throw new Error(t("mods.modOrderTab.progress.modNotFound"));

    const apiKey = useNexusModsStore.getState().apiKey;
    if (!apiKey) throw new Error("API key is not set");

    const ids = parseNexusModsUrl(mod.url);
    if (!ids) throw new Error("URL could not be parsed");

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.endorsingMod"),
    });

    console.log("Endorsing mod:", mod.url, mod.version);
    await nexusmodsApi.endorse(
      apiKey,
      ids.gameDomain,
      ids.gameScopedId,
      mod.version,
    );
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}

export async function abstain(key: string) {
  if (!(await checkApiKey())) return;

  const loadingModalState = loadingModal();
  try {
    const mod = useModsStore.getState().getMod(key);
    if (!mod) throw new Error(t("mods.modOrderTab.progress.modNotFound"));

    const apiKey = useNexusModsStore.getState().apiKey;
    if (!apiKey) throw new Error("API key is not set");

    const ids = parseNexusModsUrl(mod.url);
    if (!ids) throw new Error("URL could not be parsed");

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.abstainingFromEndorsingMod"),
    });

    console.log("Abstaining from endorsing mod:", mod.url, mod.version);
    await nexusmodsApi.abstain(
      apiKey,
      ids.gameDomain,
      ids.gameScopedId,
      mod.version,
    );
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}

export async function retrieveModInfoAll() {
  if (!(await checkApiKey())) return false;

  const loadingModalState = loadingModal();
  try {
    const mods = useModsStore.getState().mods;
    if (mods.length === 0) {
      addToast({
        title: t("mods.modOrderTab.toasts.noModsToRetrieveInfo"),
        variant: "secondary",
      });
      return false;
    }

    const apiKey = useNexusModsStore.getState().apiKey;
    if (!apiKey) throw new Error("API key is not set");

    const { retrievedCount } = await nexusmodsApi.retrieveModInfoAll(
      apiKey,
      mods,
      (data) => loadingModalState.update(data),
    );

    addToast({
      title: t("mods.modOrderTab.toasts.infoRetrievedWithCount", {
        count: retrievedCount,
      }),
      variant: "success",
    });
    return true;
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
    return false;
  } finally {
    await loadingModalState.close();
  }
}

export async function endorseAll() {
  if (!(await checkApiKey())) return;

  const loadingModalState = loadingModal();
  try {
    const mods = useModsStore.getState().mods;
    if (mods.length === 0) return false;

    const apiKey = useNexusModsStore.getState().apiKey;
    if (!apiKey) throw new Error("API key is not set");

    const { endorsedCount } = await nexusmodsApi.endorseAll(
      apiKey,
      mods,
      (data) => loadingModalState.update(data),
    );

    addToast({
      title: t("mods.modOrderTab.toasts.modsEndorsed", {
        count: endorsedCount,
      }),
      variant: "success",
    });
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
    return false;
  } finally {
    await loadingModalState.close();
  }
}

export async function trackModFile(key: string) {
  if (!(await checkApiKey())) return;

  const loadingModalState = loadingModal();
  try {
    const mod = useModsStore.getState().getMod(key);
    if (!mod) throw new Error(t("mods.modOrderTab.progress.modNotFound"));

    const apiKey = useNexusModsStore.getState().apiKey;
    if (!apiKey) throw new Error("API key is not set");

    const ids = parseNexusModsUrl(mod.url);
    if (!ids) throw new Error("URL could not be parsed");

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.listingModFiles"),
    });

    console.log("Listing mod files for", mod.url);
    const modFiles = await NexusMods.api.listModFiles(
      apiKey,
      ids.gameDomain,
      ids.gameScopedId,
      null,
    );

    const state: TrackModFileState = {
      key,
      gameDomain: ids.gameDomain,
      gameScopedId: ids.gameScopedId,
      modFiles,
    };

    await loadingModalState.close();
    const file = await openModal(TrackModFileModal, state);
    if (!file) return;

    const modfile = await NexusMods.api.getModFileInfoFromModFiles(
      ids.gameDomain,
      ids.gameScopedId,
      file.fileId,
      modFiles,
    );
    useNexusModsStore.getState().addOrUpdateModfile(modfile);

    useModsStore
      .getState()
      .setMod(key, (mod) => ({ ...mod, nexusFileId: file.fileId }));

    addToast({
      title: t("mods.modOrderTab.toasts.fileTracked"),
      text: modfile.name,
      variant: "success",
    });
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}

export async function checkForUpdates() {
  if (!(await retrieveModInfoAll())) return;

  const getLatestVersion = useNexusModsStore.getState().getLatestVersion;
  const isModOutdated = useNexusModsStore.getState().isModOutdated;

  const outdatedMods: OutdatedMod[] = [];
  const mods = useModsStore.getState().mods;
  for (const mod of mods) {
    const ids = parseNexusModsUrl(mod.url);
    if (!ids) {
      // If a single mod has an invalid URL, don't stop here. Log and move on:
      console.warn(`Couldn't extract IDs from URL: '${mod.url}'`);
      continue;
    }

    const latestVersion = getLatestVersion({
      gameDomain: ids.gameDomain,
      gameScopedId: ids.gameScopedId,
      fileId: mod.nexusFileId,
    });
    if (isModOutdated(mod) && latestVersion != undefined) {
      outdatedMods.push({
        key: mod.key,
        title: mod.title,
        gameDomain: ids.gameDomain,
        gameScopedId: ids.gameScopedId,
        currentVersion: mod.version,
        latestVersion,
      });
    }
  }
  await openModal(OutdatedModsModal, { outdatedMods });
}
