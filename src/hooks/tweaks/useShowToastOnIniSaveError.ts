import { commandErrorToString } from "@/commands/errors";
import { addToast } from "@/hooks/useToasts";
import { useAtomValue } from "jotai";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { errorAtom } from "./useTweak";

export default function useShowToastOnIniSaveError() {
  const { t } = useTranslation();
  const saveError = useAtomValue(errorAtom);
  useEffect(() => {
    if (saveError) {
      addToast({
        key: "ini-save-failed",
        title: t("errors.iniSaveFailed"),
        text: commandErrorToString(saveError),
        variant: "danger",
      });
    }
  }, [saveError, t]);
}
