import { commands, DirEntry, ManagedMod } from "@/commands/bindings";
import { AnyError, commandErrorToString } from "@/commands/errors";
import Mods from "@/commands/mods";
import ModArchiveImportModal from "@/components/modals/mods/modInstallation/ModArchiveImportModal";
import ModInstallationDetailsModal from "@/components/modals/mods/modInstallation/ModInstallationDetailsModal";
import { errorModal, loadingModal, openModal } from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import { updateModsStore, useModsStore } from "@/stores/mods";
import { useProfilesStore } from "@/stores/profiles";
import { useResourceListStore } from "@/stores/resourceList";
import { path } from "@tauri-apps/api";
import * as dialog from "@tauri-apps/plugin-dialog";
import { t } from "i18next";
import { createBaseManagedMod } from "./utils";

/** @returns whether the mod was actually installed (false when the user cancelled or an error occurred) */
async function openInstallModal(
  modDetails: ManagedMod,
  fileContents: DirEntry[],
  updateModKey?: string,
): Promise<boolean> {
  const result = await openModal(ModInstallationDetailsModal, {
    mod: modDetails,
    updateModKey,
    fileContents,
  });
  if (result) {
    return await installMod(result.mod, result.paths);
  } else {
    await abortInstallation();
    return false;
  }
}

/** Copy file (or extract archive) into temporary directory */
export async function installFromFile(): Promise<boolean> {
  try {
    const filePath = await dialog.open({
      directory: false,
      multiple: false,
    });
    if (!filePath) return false;
    return await installFromFileWithPath(filePath, {});
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
    return false;
  }
}

/** Copy file (or extract archive) into temporary directory */
export async function installFromFileWithPath(
  filePath: string,
  partialModDetails: Partial<ManagedMod>,
  updateModKey?: string,
): Promise<boolean> {
  const loadingModalState = loadingModal();
  try {
    const modsPath = useProfilesStore.getState().getModsPath();
    const tmpPath = useProfilesStore.getState().getModsTmpPath();
    if (!modsPath || !tmpPath) throw new Error(t("mods.errors.unsetModsPath"));

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.copyingFile"),
    });

    const fileContents = await Mods.actions.tempFolder.createFromFileOrArchive(
      modsPath,
      filePath,
    );

    const basename = await path.basename(filePath);
    const modDetails = {
      ...createBaseManagedMod(basename),
      ...partialModDetails,
    };

    const rootFolder = await Mods.actions.tempFolder.detectRootFolder(tmpPath);
    modDetails.options.rootFolder = rootFolder;

    await loadingModalState.close();
    return await openInstallModal(modDetails, fileContents, updateModKey);
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
    return false;
  } finally {
    await loadingModalState.close();
  }
}

/**
 * Copy files and folders into temporary directory.
 * Automatically selects appropriate function:
 * - If a single file is passed and the file is an archive, attempts to extract it.
 * - If a single folder is passed, copies it's content.
 * - Otherwise copies all files and folders, not extracting anything.
 */
export async function installFromPaths(
  filePaths: string[],
  partialModDetails: Partial<ManagedMod>,
): Promise<boolean> {
  const loadingModalState = loadingModal();
  try {
    const modsPath = useProfilesStore.getState().getModsPath();
    const tmpPath = useProfilesStore.getState().getModsTmpPath();
    if (!modsPath || !tmpPath) throw new Error(t("mods.errors.unsetModsPath"));

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.copyingFiles"),
    });

    const isFile =
      filePaths.length == 1 && (await commands.isFile(filePaths[0]));
    const isDir =
      filePaths.length == 1 && (await commands.isDirectory(filePaths[0]));

    let fileContents;
    if (isFile) {
      console.log("installFromPaths got a single file path:", filePaths[0]);
      fileContents = await Mods.actions.tempFolder.createFromFileOrArchive(
        modsPath,
        filePaths[0],
      );
    } else if (isDir) {
      console.log("installFromPaths got a single folder path:", filePaths[0]);
      fileContents = await Mods.actions.tempFolder.createFromFolder(
        modsPath,
        filePaths[0],
      );
    } else {
      console.log("installFromPaths got multiple paths:", filePaths);
      fileContents = await Mods.actions.tempFolder.createFromFiles(
        modsPath,
        filePaths,
      );
    }

    const basename =
      filePaths.length === 1 ? await path.basename(filePaths[0]) : undefined;
    const modDetails = {
      ...createBaseManagedMod(basename),
      ...partialModDetails,
    };

    const rootFolder = await Mods.actions.tempFolder.detectRootFolder(tmpPath);
    modDetails.options.rootFolder = rootFolder;

    await loadingModalState.close();
    return await openInstallModal(modDetails, fileContents);
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
    return false;
  } finally {
    await loadingModalState.close();
  }
}

/** Copy folder contents into temporary directory */
export async function installFromFolder(): Promise<boolean> {
  const loadingModalState = loadingModal();
  try {
    const folderPath = await dialog.open({
      directory: true,
      multiple: false,
    });
    if (!folderPath) return false;

    const modsPath = useProfilesStore.getState().getModsPath();
    const tmpPath = useProfilesStore.getState().getModsTmpPath();
    if (!modsPath || !tmpPath) throw new Error(t("mods.errors.unsetModsPath"));

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.copyingFolderContents"),
    });

    const fileContents = await Mods.actions.tempFolder.createFromFolder(
      modsPath,
      folderPath,
    );

    const basename = await path.basename(folderPath);
    const modDetails = createBaseManagedMod(basename);

    const rootFolder = await Mods.actions.tempFolder.detectRootFolder(tmpPath);
    modDetails.options.rootFolder = rootFolder;

    await loadingModalState.close();
    return await openInstallModal(modDetails, fileContents);
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
    return false;
  } finally {
    await loadingModalState.close();
  }
}

/** Create mod from contents of temporary directory and entered mod details */
async function installMod(
  modDetails: ManagedMod,
  selectedPaths: string[],
): Promise<boolean> {
  const loadingModalState = loadingModal();
  try {
    const modsPath = useProfilesStore.getState().getModsPath();
    if (!modsPath) throw new Error(t("mods.errors.unsetModsPath"));

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.installingMod"),
    });

    const managedMods = useModsStore.getState().getManagedMods();
    const update = await Mods.actions.installation.installFromTempFolder(
      managedMods,
      modsPath,
      modDetails,
      selectedPaths,
    );
    updateModsStore(update);

    addToast({
      title: t("mods.modOrderTab.toasts.modInstalled"),
      text: modDetails.title,
    });
    return true;
  } catch (error) {
    console.error(error);
    addToast({
      title: t("mods.modOrderTab.toasts.modInstallFailed"),
      text: t("common.error") + ": " + commandErrorToString(error as AnyError),
      variant: "danger",
    });
    return false;
  } finally {
    await loadingModalState.close();
  }
}

/** Delete the temporary directory to clean up */
async function abortInstallation() {
  const loadingModalState = loadingModal();
  try {
    const modsPath = useProfilesStore.getState().getModsPath();
    if (!modsPath) throw new Error(t("mods.errors.unsetModsPath"));

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.cleaningUp"),
    });

    await Mods.actions.tempFolder.delete(modsPath);
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}

/** Imports all installed *.ba2 archives belonging to mods that are not managed by the mod manager. */
export async function importInstalledArchives() {
  const loadingModalState = loadingModal();
  try {
    const state = useModsStore.getState().state;
    const resources = useResourceListStore.getState().resources;
    const gameDataPath = useProfilesStore.getState().getGameDataPath();
    if (!gameDataPath) throw new Error(t("mods.errors.unsetGamePath"));

    loadingModalState.open({
      label: t("common.loading"),
    });

    const deployedResources = (await Mods.utils.getDeployedArchives(state)).map(
      (resource) => resource.archiveName,
    );

    const resourcesNotBelongingToAnyMod = [];
    for (const resource of resources) {
      if (deployedResources.includes(resource)) continue;
      if (!(await commands.isFile(await path.join(gameDataPath, resource))))
        continue;
      resourcesNotBelongingToAnyMod.push(resource);
    }

    await loadingModalState.close();
    const result = await openModal(ModArchiveImportModal, {
      archives: resourcesNotBelongingToAnyMod,
    });
    if (result) {
      await installArchives(result.modName, result.archiveNames, {});
    }
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}

/** Copy archives and install the mod */
async function installArchives(
  modName: string,
  archiveNames: string[],
  partialModDetails: Partial<ManagedMod>,
) {
  const loadingModalState = loadingModal();
  try {
    const managedMods = useModsStore.getState().getManagedMods();
    const modsPath = useProfilesStore.getState().getModsPath();
    const gamePath = useProfilesStore.getState().getGamePath();
    if (!modsPath || !gamePath)
      throw new Error(t("mods.errors.unsetModsPathOrGamePath"));

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.installingMod"),
    });

    const modDetails = {
      ...createBaseManagedMod(modName),
      ...partialModDetails,
    };

    const update = await Mods.actions.installation.installFromExistingArchives(
      managedMods,
      gamePath,
      modsPath,
      modDetails,
      archiveNames,
    );
    updateModsStore(update);

    addToast({
      title: t("mods.modOrderTab.toasts.modInstalled"),
      text: modDetails.title,
    });
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}
