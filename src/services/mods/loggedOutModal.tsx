import { messageModal } from "@/hooks/useModal";
import { t } from "i18next";
import { Trans } from "react-i18next";
import { Link } from "react-router-dom";

export async function showLoggedOutModal() {
  await messageModal({
    title: t("mods.modOrderTab.modals.loggedOutModal.title"),
    children: (
      <p>
        <Trans
          t={t}
          i18nKey="mods.modOrderTab.modals.loggedOutModal.message"
          components={{ a: <Link to="/nexusmods" /> }}
        />
      </p>
    ),
  });
}
