import { ToolBar, ToolButton } from "@/components/common";
import {
  addArchive,
  addUnlistedArchives,
  removeGameArchives,
  removeNonExistantArchives,
} from "@/services/mods";
import {
  faBroom,
  faMagnifyingGlass,
  faPlusSquare,
} from "@fortawesome/free-solid-svg-icons";
import { useTranslation } from "react-i18next";

export default function ToolRow() {
  const { t } = useTranslation();
  return (
    <ToolBar>
      <ToolButton
        icon={faPlusSquare}
        width={120}
        onClick={() => addArchive().catch(console.error)}
      >
        {t("mods.resourceListTab.toolbar.addArchiveName")}
      </ToolButton>
      <ToolButton
        icon={faMagnifyingGlass}
        width={120}
        onClick={() => addUnlistedArchives().catch(console.error)}
      >
        {t("mods.resourceListTab.toolbar.addUnlisted")}
      </ToolButton>
      <ToolButton
        icon={faBroom}
        width={120}
        onClick={() => removeNonExistantArchives().catch(console.error)}
      >
        {t("mods.resourceListTab.toolbar.removeUnavailable")}
      </ToolButton>
      <ToolButton
        icon={faBroom}
        width={120}
        onClick={() => removeGameArchives().catch(console.error)}
      >
        {t("mods.resourceListTab.toolbar.removeGameArchives")}
      </ToolButton>
    </ToolBar>
  );
}
