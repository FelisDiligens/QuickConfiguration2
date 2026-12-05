import Downloads from "@/commands/downloads";
import { AnyError, commandErrorToString } from "@/commands/errors";
import { ToolBar, ToolButton } from "@/components/common";
import { addToast } from "@/hooks/useToasts";
import { faBroom } from "@fortawesome/free-solid-svg-icons";
import { t } from "i18next";
import { useTranslation } from "react-i18next";

async function removeDeletedFiles() {
  try {
    const removedCount = await Downloads.cleanupDownloads();
    addToast(
      t("mods.downloadsTab.toasts.removedDeletedDownloads"),
      t("mods.downloadsTab.toasts.removedDeletedDownloadsText", {
        count: removedCount,
      }),
      "success",
    );
  } catch (error) {
    addToast(
      t("mods.downloadsTab.toasts.removeDeletedDownloadsFailed"),
      commandErrorToString(error as AnyError),
      "danger",
    );
  }
}

export default function ToolRow() {
  const { t } = useTranslation();
  return (
    <ToolBar>
      <ToolButton
        icon={faBroom}
        width={120}
        onClick={() => removeDeletedFiles().catch(console.error)}
      >
        {t("mods.downloadsTab.toolbar.removeDeletedFiles")}
      </ToolButton>
    </ToolBar>
  );
}
