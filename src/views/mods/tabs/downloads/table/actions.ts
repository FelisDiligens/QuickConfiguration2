import { commands, type Download, type ManagedMod } from "@/commands/bindings";
import Downloads from "@/commands/downloads";
import { type AnyError } from "@/commands/errors";
import { confirmModal, errorModal } from "@/hooks/useModal";
import { installFromFileWithPath } from "@/services/mods";
import { useModsStore } from "@/stores/mods";
import { useNexusModsStore } from "@/stores/nexusmods";
import { resolveModKeyForDownload } from "@/utils/downloads";
import { dirname } from "@tauri-apps/api/path";
import { useTranslation } from "react-i18next";

export function installDownload(download: Download) {
  const source = download.source?.nexusMods;
  const modfile = source
    ? useNexusModsStore.getState().getModfile(source)
    : undefined;
  const details: Partial<ManagedMod> = {
    ...(source
      ? {
          url: `https://www.nexusmods.com/${source.gameDomain}/mods/${source.gameScopedId}`,
          nexusFileId: source.fileId,
        }
      : {}),
    ...(modfile?.name ? { title: modfile.name } : {}),
    ...(modfile?.version ? { version: modfile.version } : {}),
  };
  const updateModKey = resolveModKeyForDownload(
    download,
    useModsStore.getState().mods,
  );
  installFromFileWithPath(download.filePath, details, updateModKey)
    .then((installed) => {
      if (installed)
        return Downloads.setDownloadStatus(download.id, "installed");
    })
    .catch(console.error);
}

export async function deleteDownload(
  download: Download,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const ok = await confirmModal({
    title: t("mods.downloadsTab.table.deleteConfirmTitle"),
    children: t("mods.downloadsTab.table.deleteConfirmText", {
      fileName: download.fileName,
    }),
  });
  if (!ok) return;
  try {
    await Downloads.deleteDownload(download.id, true);
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  }
}

export async function showInFolder(filePath: string) {
  try {
    await commands.openPathInFileExplorer(await dirname(filePath));
  } catch (error) {
    console.error(error);
    void errorModal({ reason: error as AnyError });
  }
}
