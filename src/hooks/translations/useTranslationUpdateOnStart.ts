import { commands } from "@/commands/bindings";
import { addToast } from "@/hooks/useToasts";
import { translationUpdateService } from "@/services/translations";
import { useSettingsStore } from "@/stores/settings";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

let checked = false;

export function useTranslationUpdateOnStart() {
  const { t } = useTranslation();

  useEffect(() => {
    // Read the setting non-reactively: the check should only run once on start.
    if (!useSettingsStore.getState().downloadTranslationsOnStart) return;
    if (checked) return;
    checked = true;
    async function checkAndUpdate() {
      if (await commands.isDebug()) return;
      const newTranslationsAvailable = await translationUpdateService.check();
      if (!newTranslationsAvailable) return;
      const newTranslations = await translationUpdateService.update();
      if (newTranslations == null || newTranslations.length == 0) return;
      addToast({
        title: t("updates.toasts.translationsDownloaded"),
        text: t("updates.toasts.translationsDownloadedText", {
          count: newTranslations.length,
          files: newTranslations.join(", "),
        }),
      });
    }
    checkAndUpdate().catch(console.error);
    // `checked` guards against re-running when `t` changes (language switch).
  }, [t]);
}
