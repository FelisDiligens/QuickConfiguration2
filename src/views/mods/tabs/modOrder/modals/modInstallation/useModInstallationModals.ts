import { commands, DirEntry, ManagedMod } from "@/commands/bindings";
import { AnyError, commandErrorToString } from "@/commands/errors";
import Mods from "@/commands/mods";
import { errorModal, loadingModal, openModal } from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import { createBaseManagedMod } from "@/services/mods";
import { updateModsStore, useModsStore } from "@/stores/mods";
import { useProfilesStore } from "@/stores/profiles";
import ModInstallationDetailsModal from "@/views/mods/tabs/modOrder/modals/modInstallation/ModInstallationDetailsModal";
import { path } from "@tauri-apps/api";
import * as dialog from "@tauri-apps/plugin-dialog";
import { useTranslation } from "react-i18next";

export function useModInstallationModals() {
  const { t } = useTranslation();

  /** @returns whether the mod was actually installed (false when the user cancelled or an error occurred) */
  const openInstallModal = async (
    modDetails: ManagedMod,
    fileContents: DirEntry[],
    updateModKey?: string,
  ): Promise<boolean> => {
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
  };

  /** Copy file (or extract archive) into temporary directory */
  const installFromFile = async (): Promise<boolean> => {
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
  };

  /** Copy file (or extract archive) into temporary directory */
  const installFromFileWithPath = async (
    filePath: string,
    partialModDetails: Partial<ManagedMod>,
    updateModKey?: string,
  ): Promise<boolean> => {
    const loadingModalState = loadingModal();
    try {
      const modsPath = useProfilesStore.getState().getModsPath();
      const tmpPath = useProfilesStore.getState().getModsTmpPath();
      if (!modsPath || !tmpPath)
        throw new Error(t("mods.errors.unsetModsPath"));

      loadingModalState.open({
        label: t("mods.modOrderTab.progress.copyingFile"),
      });

      const fileContents =
        await Mods.actions.tempFolder.createFromFileOrArchive(
          modsPath,
          filePath,
        );

      const basename = await path.basename(filePath);
      const modDetails = {
        ...createBaseManagedMod(basename),
        ...partialModDetails,
      };

      const rootFolder =
        await Mods.actions.tempFolder.detectRootFolder(tmpPath);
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
  };

  /**
   * Copy files and folders into temporary directory.
   * Automatically selects appropriate function:
   * - If a single file is passed and the file is an archive, attempts to extract it.
   * - If a single folder is passed, copies it's content.
   * - Otherwise copies all files and folders, not extracting anything.
   */
  const installFromPaths = async (
    filePaths: string[],
    partialModDetails: Partial<ManagedMod>,
  ): Promise<boolean> => {
    const loadingModalState = loadingModal();
    try {
      const modsPath = useProfilesStore.getState().getModsPath();
      const tmpPath = useProfilesStore.getState().getModsTmpPath();
      if (!modsPath || !tmpPath)
        throw new Error(t("mods.errors.unsetModsPath"));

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

      const rootFolder =
        await Mods.actions.tempFolder.detectRootFolder(tmpPath);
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
  };

  /** Copy folder contents into temporary directory */
  const installFromFolder = async (): Promise<boolean> => {
    const loadingModalState = loadingModal();
    try {
      const folderPath = await dialog.open({
        directory: true,
        multiple: false,
      });
      if (!folderPath) return false;

      const modsPath = useProfilesStore.getState().getModsPath();
      const tmpPath = useProfilesStore.getState().getModsTmpPath();
      if (!modsPath || !tmpPath)
        throw new Error(t("mods.errors.unsetModsPath"));

      loadingModalState.open({
        label: t("mods.modOrderTab.progress.copyingFolderContents"),
      });

      const fileContents = await Mods.actions.tempFolder.createFromFolder(
        modsPath,
        folderPath,
      );

      const basename = await path.basename(folderPath);
      const modDetails = createBaseManagedMod(basename);

      const rootFolder =
        await Mods.actions.tempFolder.detectRootFolder(tmpPath);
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
  };

  /** Create mod from contents of temporary directory and entered mod details */
  const installMod = async (
    modDetails: ManagedMod,
    selectedPaths: string[],
  ): Promise<boolean> => {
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

      addToast(t("mods.modOrderTab.toasts.modInstalled"), modDetails.title);
      return true;
    } catch (error) {
      console.error(error);
      addToast(
        t("mods.modOrderTab.toasts.modInstallFailed"),
        t("common.error") + ": " + commandErrorToString(error as AnyError),
        "danger",
      );
      return false;
    } finally {
      await loadingModalState.close();
    }
  };

  /** Delete the temporary directory to clean up */
  const abortInstallation = async () => {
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
  };

  return {
    installFromFile,
    installFromFileWithPath,
    installFromPaths,
    installFromFolder,
  };
}
