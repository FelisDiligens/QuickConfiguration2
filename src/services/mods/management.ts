import { AnyError, commandErrorToString } from "@/commands/errors";
import Mods from "@/commands/mods";
import ModConflictingFilesModal from "@/components/modals/mods/modActions/ModConflictingFilesModal";
import {
  confirmModal,
  errorModal,
  loadingModal,
  openModal,
} from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import { updateModsStore, useModsStore } from "@/stores/mods";
import { useProfilesStore } from "@/stores/profiles";
import { t } from "i18next";

export async function uninstallMod(key: string) {
  const loadingModalState = loadingModal();
  try {
    const modsPath = useProfilesStore.getState().getModsPath();
    if (!modsPath) throw new Error(t("mods.errors.unsetModsPath"));

    const managedMods = useModsStore.getState().getManagedMods();
    const modTitle = useModsStore.getState().getMod(key)?.title || key;

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.deletingMod"),
    });

    const update = await Mods.actions.mod.uninstall(managedMods, modsPath, key);
    updateModsStore(update);

    addToast({
      title: t("mods.modOrderTab.toasts.modDeleted"),
      text: modTitle,
    });
  } catch (error) {
    console.error(error);
    addToast({
      title: t("mods.modOrderTab.toasts.modDeletedFailed"),
      text: t("common.error") + ": " + commandErrorToString(error as AnyError),
      variant: "danger",
    });
  } finally {
    await loadingModalState.close();
  }
}

export async function deleteMod(key: string) {
  const mod = useModsStore.getState().getMod(key);
  if (!mod) return;
  const confirmed = await confirmModal({
    title: t("mods.modOrderTab.modals.deleteModTitle"),
    children: t("mods.modOrderTab.modals.deleteModText", {
      mod: mod.title || "",
    }),
  });
  if (confirmed) await uninstallMod(key);
}

export async function showConflictingFiles() {
  const loadingModalState = loadingModal();
  try {
    const modsPath = useProfilesStore.getState().getModsPath();
    if (!modsPath) throw new Error(t("mods.errors.unsetModsPath"));

    loadingModalState.open({
      label: t("mods.modOrderTab.progress.checkingForConflicts"),
    });

    const mods = useModsStore.getState().mods;
    const conflicts = await Mods.utils.getConflictingFiles(modsPath, mods);

    await openModal(ModConflictingFilesModal, { conflicts });
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}
