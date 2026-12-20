import { commands } from "@/commands/bindings";
import { addToast } from "@/hooks/useToasts";
import { updaterService } from "@/services/updater";
import { useSettingsStore } from "@/stores/settings";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

let checked = false;

export function useUpdateCheckOnStart() {
  const { t } = useTranslation();

  useEffect(() => {
    // Read the setting non-reactively: the check should only run once on start.
    if (!useSettingsStore.getState().checkForUpdatesOnStart) return;
    if (checked) return;
    checked = true;
    async function checkForUpdates() {
      if (await commands.isDebug()) return;
      const update = await updaterService.check();
      if (update) {
        addToast({
          title: t("updates.toasts.updateAvailable"),
          text: t("updates.toasts.updateAvailableText", {
            version: update?.version,
          }),
        });
      }
    }
    checkForUpdates().catch(console.error);
    // `checked` guards against re-running when `t` changes (language switch).
  }, [t]);
}
