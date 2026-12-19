import { getFileSize } from "@/commands/additions";
import { commands } from "@/commands/bindings";
import { AnyError } from "@/commands/errors";
import Mods from "@/commands/mods";
import Archive2AutoPackModal from "@/components/modals/mods/archive2/Archive2AutoPackModal";
import Archive2CreateModal from "@/components/modals/mods/archive2/Archive2CreateModal";
import Archive2ErrorModal from "@/components/modals/mods/archive2/Archive2ErrorModal";
import Archive2ExtractModal from "@/components/modals/mods/archive2/Archive2ExtractModal";
import Archive2InfoModal from "@/components/modals/mods/archive2/Archive2InfoModal";
import { ExtendedArchive2Info } from "@/components/modals/mods/archive2/types";
import { loadingModal, openModal } from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import * as dialog from "@tauri-apps/plugin-dialog";
import { t } from "i18next";

export async function openArchive() {
  try {
    await commands.archive2OpenProgram();
  } catch (error) {
    console.error(error);
    void openModal(Archive2ErrorModal, { reason: error as AnyError });
  }
}

export async function exploreArchive() {
  const path = await dialog.open({
    directory: false,
    multiple: false,
  });
  if (path == null) return;

  try {
    await commands.archive2ExploreArchive(path);
  } catch (error) {
    console.error(error);
    void openModal(Archive2ErrorModal, { reason: error as AnyError });
  }
}

export async function readArchiveInfo() {
  const path = await dialog.open({
    directory: false,
    multiple: false,
  });
  if (path == null) return;

  const loadingModalState = loadingModal().open({
    label: t("common.loading"),
  });
  try {
    const info = await commands.archive2ReadArchive(path);
    const size = await getFileSize(path);
    const extendedInfo: ExtendedArchive2Info = {
      ...info,
      fileSize: size,
      filePath: path,
    };
    await loadingModalState.close();
    await openModal(Archive2InfoModal, { info: extendedInfo });
  } catch (error) {
    console.error(error);
    void openModal(Archive2ErrorModal, { reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}

export async function createArchive() {
  const result = await openModal(Archive2CreateModal, undefined);
  if (!result) return;

  const loadingModalState = loadingModal().open({
    label: t("mods.modOrderTab.progress.creatingArchive"),
  });
  try {
    await commands.archive2CreateArchive(
      result.archivePath,
      result.sourcePath,
      result.format,
      result.compression,
    );
    addToast({
      title: t("mods.modOrderTab.toasts.archive2Created"),
      variant: "success",
    });
  } catch (error) {
    console.error(error);
    void openModal(Archive2ErrorModal, { reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}

export async function extractArchive() {
  const result = await openModal(Archive2ExtractModal, undefined);
  if (!result) return;

  const loadingModalState = loadingModal().open({
    label: t("mods.modOrderTab.progress.extractingArchive"),
  });
  try {
    await commands.archive2ExtractArchive(
      result.archivePath,
      result.destinationPath,
    );
    addToast({
      title: t("mods.modOrderTab.toasts.archive2Extracted"),
      variant: "success",
    });
  } catch (error) {
    console.error(error);
    void openModal(Archive2ErrorModal, { reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}

export async function autoPackBa2Archives() {
  const result = await openModal(Archive2AutoPackModal, undefined);
  if (!result) return;

  const loadingModalState = loadingModal().open({
    label: t("mods.modOrderTab.progress.autoPackingArchives"),
  });
  try {
    await Mods.utils.autoPackBa2Archives(
      result.modName,
      result.sourcePath,
      result.destinationPath,
      result.tempPath,
    );
    addToast({
      title: t("mods.modOrderTab.toasts.archive2AutoPacked"),
      variant: "success",
    });
  } catch (error) {
    console.error(error);
    void openModal(Archive2ErrorModal, { reason: error as AnyError });
  } finally {
    await loadingModalState.close();
  }
}
