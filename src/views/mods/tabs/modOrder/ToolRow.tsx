import {
  ToolBar,
  ToolButton,
  ToolDropdown,
  ToolSeparator,
} from "@/components/common";
import { urls } from "@/info";
import { openDragAndDropWindow } from "@/services/dndWindow";
import {
  autoPackBa2Archives,
  checkForUpdates,
  createArchive,
  deployMods,
  endorseAll,
  exploreArchive,
  extractArchive,
  importInstalledArchives,
  installFromFile,
  installFromFolder,
  openArchive,
  readArchiveInfo,
  retrieveModInfoAll,
  showConflictingFiles,
} from "@/services/mods";
import { useModsStore } from "@/stores/mods";
import {
  faBoxesStacked,
  faCircleCheck,
  faCircleDown,
  faCircleQuestion,
  faCircleXmark,
  faDownload,
  faEllipsis,
  faFileArrowDown,
  faFileCircleExclamation,
  faFileCirclePlus,
  faFileImport,
  faFolderPlus,
  faPlusSquare,
  faRefresh,
  faServer,
  faThumbsUp,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { open } from "@tauri-apps/plugin-shell";
import { Dropdown } from "react-bootstrap";
import { useTranslation } from "react-i18next";

export default function ToolRow() {
  const { t } = useTranslation();

  const modsEnabled = useModsStore((store) => store.enabled);
  const enableModsGlobally = useModsStore((store) => store.enableModsGlobally);
  const disableModsGlobally = useModsStore(
    (store) => store.disableModsGlobally,
  );
  const deploymentNecessary = useModsStore((store) =>
    store.isDeploymentNecessary(),
  );

  return (
    <ToolBar>
      <ToolDropdown
        icon={faPlusSquare}
        label={t("mods.modOrderTab.toolbar.installMod")}
      >
        <Dropdown.Item onClick={() => installFromFile().catch(console.error)}>
          <FontAwesomeIcon icon={faFileCirclePlus} />
          &nbsp;
          {t("mods.modOrderTab.toolbar.installFromFile")}
        </Dropdown.Item>
        <Dropdown.Item onClick={() => installFromFolder().catch(console.error)}>
          <FontAwesomeIcon icon={faFolderPlus} />
          &nbsp;
          {t("mods.modOrderTab.toolbar.installFromFolder")}
        </Dropdown.Item>
        <Dropdown.Item onClick={openDragAndDropWindow}>
          <FontAwesomeIcon icon={faFileArrowDown} />
          &nbsp;{t("mods.modOrderTab.toolbar.openDragAndDropWindow")}
        </Dropdown.Item>
      </ToolDropdown>
      <ToolSeparator />
      <ToolButton
        icon={faCircleDown}
        variant={deploymentNecessary ? "primary" : undefined}
        onClick={() => deployMods().catch(console.error)}
      >
        {t("mods.modOrderTab.toolbar.deployMods")}
      </ToolButton>
      {modsEnabled ? (
        <ToolButton icon={faCircleXmark} onClick={disableModsGlobally}>
          {t("mods.modOrderTab.toolbar.disableMods")}
        </ToolButton>
      ) : (
        <ToolButton icon={faCircleCheck} onClick={enableModsGlobally}>
          {t("mods.modOrderTab.toolbar.enableMods")}
        </ToolButton>
      )}
      <ToolSeparator />
      <ToolDropdown
        icon={faServer}
        label={t("mods.modOrderTab.toolbar.nexusMods")}
      >
        <Dropdown.Item onClick={() => checkForUpdates().catch(console.error)}>
          <FontAwesomeIcon icon={faRefresh} />
          &nbsp;
          {t("mods.modOrderTab.toolbar.checkForUpdates")}
        </Dropdown.Item>
        <Dropdown.Item
          onClick={() => retrieveModInfoAll().catch(console.error)}
        >
          <FontAwesomeIcon icon={faDownload} />
          &nbsp;
          {t("mods.modOrderTab.toolbar.downloadModInfo")}
        </Dropdown.Item>
        <Dropdown.Item onClick={() => endorseAll().catch(console.error)}>
          <FontAwesomeIcon icon={faThumbsUp} />
          &nbsp;
          {t("mods.modOrderTab.toolbar.endorseAllMods")}
        </Dropdown.Item>
      </ToolDropdown>
      <ToolDropdown
        icon={faBoxesStacked}
        label={t("mods.modOrderTab.toolbar.archive2")}
      >
        <Dropdown.Item onClick={() => openArchive().catch(console.error)}>
          {t("mods.modOrderTab.toolbar.openArchive2")}
        </Dropdown.Item>
        <Dropdown.Item onClick={() => exploreArchive().catch(console.error)}>
          {t("mods.modOrderTab.toolbar.exploreBa2Archive")}
        </Dropdown.Item>
        <Dropdown.Item onClick={() => extractArchive().catch(console.error)}>
          {t("mods.modOrderTab.toolbar.extractBa2Archive")}
        </Dropdown.Item>
        <Dropdown.Item onClick={() => createArchive().catch(console.error)}>
          {t("mods.modOrderTab.toolbar.createBa2Archive")}
        </Dropdown.Item>
        <Dropdown.Item
          onClick={() => autoPackBa2Archives().catch(console.error)}
        >
          {t("mods.modOrderTab.toolbar.autoPackIntoArchives")}
        </Dropdown.Item>
        <Dropdown.Item onClick={() => readArchiveInfo().catch(console.error)}>
          {t("mods.modOrderTab.toolbar.displayInfoAboutBa2Archive")}
        </Dropdown.Item>
      </ToolDropdown>
      <ToolDropdown
        icon={faEllipsis}
        label={t("mods.modOrderTab.toolbar.more")}
      >
        <Dropdown.Item
          onClick={() => importInstalledArchives().catch(console.error)}
        >
          <FontAwesomeIcon icon={faFileImport} />
          &nbsp;
          {t("mods.modOrderTab.toolbar.importInstalledArchives")}
        </Dropdown.Item>
        <Dropdown.Item
          onClick={() => showConflictingFiles().catch(console.error)}
        >
          <FontAwesomeIcon icon={faFileCircleExclamation} />
          &nbsp;{t("mods.modOrderTab.toolbar.showConflictingFiles")}
        </Dropdown.Item>
      </ToolDropdown>
      <ToolSeparator />
      <ToolButton onClick={() => open(urls.wiki.home)} icon={faCircleQuestion}>
        {t("mods.modOrderTab.toolbar.wikiAndGuides")}
      </ToolButton>
    </ToolBar>
  );
}
