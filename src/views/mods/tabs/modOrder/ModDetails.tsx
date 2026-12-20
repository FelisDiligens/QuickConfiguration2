import {
  commands,
  ManagedMod,
  ModInstallationState,
  NexusModsModFileInfo,
  NexusModsModInfo,
} from "@/commands/bindings";
import { AnyError, commandErrorToString } from "@/commands/errors";
import Mods from "@/commands/mods";
import { Entry, FlexCol, FlexRow } from "@/components/common";
import { useLazyAsync } from "@/hooks/async";
import useModinfos from "@/hooks/nexusmods/useModinfos";
import { useDebouncedReactState } from "@/hooks/useDebouncedState";
import useWindowClose from "@/hooks/useWindowClose";
import {
  abstain,
  endorse,
  retrieveModInfo,
  trackModFile,
} from "@/services/mods";
import { updateModsStore, useModsStore } from "@/stores/mods";
import { useProfilesStore } from "@/stores/profiles";
import { useSettingsStore } from "@/stores/settings";
import { parseNexusModsUrl } from "@/utils/nexusmods";
import { css } from "@emotion/react";
import {
  faArrowUpRightFromSquare,
  faDownload,
  faFolder,
  faFolderOpen,
  faLocationCrosshairs,
  faRotateLeft,
  faThumbsDown,
  faThumbsUp,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { path } from "@tauri-apps/api";
import * as dialog from "@tauri-apps/plugin-dialog";
import { open } from "@tauri-apps/plugin-shell";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Form,
  OverlayTrigger,
  Tooltip,
} from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { useDebouncedCallback } from "use-debounce";

/**
 * Hook for handling mod folder renaming with debouncing and error handling
 */
function useModFolderRename(mod: ManagedMod) {
  const { t } = useTranslation();
  const [folderName, setFolderName] = useState(mod.folderName);
  const oldFolderName = useRef("");
  const newFolderName = useRef("");

  const getManagedMods = useModsStore((store) => store.getManagedMods);
  const modToRename = useModsStore((store) => store.getMod(mod.key));
  const modsPath = useProfilesStore((store) => store.getModsPath());

  // Reset state if another mod is passed to the hook (adjust during render
  // instead of in an effect, so the UI never shows the stale folder name):
  const [prevModKey, setPrevModKey] = useState(mod.key);
  if (mod.key !== prevModKey) {
    setPrevModKey(mod.key);
    setFolderName(mod.folderName);
  }

  const {
    run: rename,
    error,
    setError,
    isPending,
  } = useLazyAsync({
    promiseFn: async (modKey: string, newFolderName: string) => {
      if (!modsPath) throw new Error(t("mods.errors.unsetModsPath"));
      if (!modToRename) throw new Error(`Mod with key ${modKey} not found`);
      return await Mods.actions.mod.renameFolder(
        getManagedMods(),
        modsPath,
        modKey,
        newFolderName,
      );
    },
    onResolved: (update) => {
      if (update) updateModsStore(update);
      console.log(
        `Renamed folder: "${oldFolderName.current}" -> "${newFolderName.current}"`,
      );
    },
    onRejected: (error: AnyError) =>
      console.error("Failed to renamed folder:", commandErrorToString(error)),
  });

  const debouncedRename = useDebouncedCallback(rename, 500);
  useEffect(() => () => debouncedRename.flush(), [debouncedRename]); // flush rename on unmount

  const handleFolderRename = (folderName: string) => {
    setError(null);
    setFolderName(folderName);
    oldFolderName.current = modToRename?.folderName || "";
    newFolderName.current = folderName;
    if (oldFolderName.current != newFolderName.current)
      debouncedRename(mod.key, folderName);
    else debouncedRename.cancel();
  };

  return {
    folderName,
    renameError: error,
    isRenaming: isPending,
    handleFolderRename,
  };
}

function PreviewImage(props: { src: string }) {
  return (
    <div
      css={css`
          background-color: black;
          height: 160px;
          flex-shrink: 0;
          & > img {
            width: 100%;
            height: 100%;
            object-fit: contain;
          }
        `}
    >
      <img src={props.src} />
    </div>
  );
}

function StickyHeader(props: {
  mod: ManagedMod;
  modinfo?: NexusModsModInfo;
  showNexusModsTitle: boolean;
  enableMod: (key: string) => void;
  disableMod: (key: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <FlexRow
      noShrink
      css={css`
        padding: 8px 12px;
        height: 90px;
        background-color: var(--bs-tertiary-bg);
      `}
    >
      {/* Left side: Title and enable checkbox */}
      <FlexCol
        grow
        gap="8px"
        css={css`
          margin-top: 4px;
        `}
      >
        <h1
          css={css`
            font-size: 1.25em;
            width: 270px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            margin: 0;
          `}
        >
          {props.showNexusModsTitle && props.modinfo?.name
            ? props.modinfo.name
            : props.mod.title}
        </h1>
        <Form.Check
          id="details_pane_enable_this_mod"
          checked={props.mod.enabled}
          onChange={(ev) => {
            if (ev.target.checked) {
              props.enableMod(props.mod.key);
            } else {
              props.disableMod(props.mod.key);
            }
          }}
          label={t("mods.modOrderTab.detailsPane.enableThisMod")}
          css={css`font-size: 0.9em;`}
        />
      </FlexCol>

      {/* Right side: Endorse/Abstain button with small text underneath */}
      {props.modinfo && (
        <FlexRow
          gap="0.5rem"
          css={css`
          position: relative;
          height: 40px;
        `}
        >
          <Button
            variant="outline-success"
            onClick={() => endorse(props.mod.key).catch(console.error)}
            disabled={props.modinfo?.endorseStatus === "Endorsed"}
            title={t("mods.modOrderTab.detailsPane.endorse")}
          >
            <FontAwesomeIcon icon={faThumbsUp} />
          </Button>
          <Button
            variant="outline-danger"
            onClick={() => abstain(props.mod.key).catch(console.error)}
            disabled={props.modinfo?.endorseStatus === "Abstained"}
            title={t("mods.modOrderTab.detailsPane.abstain")}
          >
            <FontAwesomeIcon icon={faThumbsDown} />
          </Button>
          <span
            css={css`
            position: absolute;
            bottom: -24px;
            right: 0px;
            min-width: 200px;
            height: 20px;
            text-align: right;
            font-size: 0.75em;
          `}
          >
            {props.modinfo?.endorseStatus === "Endorsed" &&
              t("mods.modOrderTab.detailsPane.endorsedText")}
            {props.modinfo?.endorseStatus === "Abstained" &&
              t("mods.modOrderTab.detailsPane.abstainedText")}
            {props.modinfo?.endorseStatus === "Undecided" &&
              t("mods.modOrderTab.detailsPane.undecidedText")}
          </span>
        </FlexRow>
      )}
    </FlexRow>
  );
}

function InfoLine(props: {
  label: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <FlexRow
      gap="0.5rem"
      css={css`
        padding: 5px 4px;
        align-items: baseline;
        justify-content: space-between;
        flex-wrap: wrap;
        & > .info-line-text {
          min-width: 0;
        }
        & > .info-line-action {
          flex-shrink: 0;
        }
      `}
    >
      <span className="info-line-text">
        <b>{props.label}</b>: {props.children}
      </span>
      {props.action && <span className="info-line-action">{props.action}</span>}
    </FlexRow>
  );
}

function Options(props: {
  mod: ManagedMod;
  state?: ModInstallationState;
  setMod: React.Dispatch<React.SetStateAction<ManagedMod>>;
  modinfo?: NexusModsModInfo;
  modfile?: NexusModsModFileInfo;
}) {
  const { t } = useTranslation();
  const { folderName, renameError, isRenaming, handleFolderRename } =
    useModFolderRename(props.mod);
  const [mod, setMod] = useDebouncedReactState(props.mod, props.setMod, 1000, {
    flushOnExit: true,
  });
  useWindowClose(() => setMod.flush(), [setMod], 10);

  const pickRootFolder = async () => {
    const gamePath = useProfilesStore.getState().getGamePath();
    const folderPath = await dialog.open({
      directory: true,
      multiple: false,
      defaultPath: gamePath || undefined,
    });
    if (!folderPath) return;
    const rootFolder = gamePath
      ? await commands.pathStripPrefix(gamePath, folderPath)
      : folderPath;
    setMod((mod) => ({
      ...mod,
      options: { ...mod.options, rootFolder },
    }));
  };

  const openModFolder = async () => {
    const modsPath = useProfilesStore.getState().getModsPath();
    if (!modsPath) {
      console.error("Mods path is null");
      return;
    }
    const folderPath = await path.join(modsPath, mod.folderName);
    commands.openPathInFileExplorer(folderPath).catch(console.error);
  };

  return (
    <FlexCol
      gap="1rem"
      css={css`
        overflow-y: auto;
        overflow-x: hidden;
        padding: 8px;
      `}
    >
      <Card>
        <CardHeader>
          {t("mods.modOrderTab.detailsPane.detailsGroup")}
        </CardHeader>
        <CardBody>
          <FlexCol gap="0.5rem">
            <Entry
              label={t("mods.modOrderTab.detailsPane.modName")}
              value={mod.title}
              onChange={(value) => {
                setMod((mod) => ({ ...mod, title: value }));
              }}
            />
            <Entry
              label={t("mods.modOrderTab.detailsPane.installedVersion")}
              value={mod.version}
              onChange={(value) => {
                setMod((mod) => ({ ...mod, version: value }));
              }}
            />
            <FlexRow gap="0.5rem">
              <Entry
                label={t("mods.modOrderTab.detailsPane.webpageUrl")}
                value={mod.url}
                onChange={(value) => {
                  setMod((mod) => ({ ...mod, url: value }));
                }}
              />
              <Button
                variant="outline-primary"
                title={t("mods.modOrderTab.detailsPane.openLinkInBrowser")}
                onClick={() => {
                  if (mod.url) open(mod.url).catch(console.error);
                }}
              >
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
              </Button>
            </FlexRow>
            <Entry
              label={t("mods.modOrderTab.detailsPane.notes")}
              value={mod.notes}
              onChange={(value) => {
                setMod((mod) => ({ ...mod, notes: value }));
              }}
            />
          </FlexCol>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          {t("mods.modOrderTab.detailsPane.installationGroup")}
        </CardHeader>
        <CardBody>
          <FlexCol gap="0.5rem">
            <FlexRow gap="0.5rem">
              <Entry
                label={t("mods.modOrderTab.detailsPane.installInto")}
                value={mod.options.rootFolder}
                onChange={(value) => {
                  setMod((mod) => ({
                    ...mod,
                    options: { ...mod.options, rootFolder: value },
                  }));
                }}
              />
              <Button
                variant="outline-primary"
                title={t("mods.modOrderTab.detailsPane.selectFolder")}
                onClick={pickRootFolder}
              >
                <FontAwesomeIcon icon={faFolder} />
              </Button>
              <Button
                variant="outline-danger"
                title={t("mods.modOrderTab.detailsPane.resetPath")}
                onClick={() => {
                  let rootFolder = ".";
                  if (props.state?.rootFolder)
                    rootFolder = props.state.rootFolder;
                  setMod((mod) => ({
                    ...mod,
                    options: { ...mod.options, rootFolder },
                  }));
                }}
              >
                <FontAwesomeIcon icon={faRotateLeft} />
              </Button>
            </FlexRow>
            <FlexRow gap="0.5rem">
              <Entry
                label={t("mods.modOrderTab.detailsPane.modFolderName")}
                value={folderName}
                onChange={handleFolderRename}
                isInvalid={!!renameError}
              />
              <Button
                variant="outline-primary"
                title={t("mods.modOrderTab.detailsPane.openModFolder")}
                onClick={openModFolder}
                disabled={isRenaming}
              >
                <FontAwesomeIcon icon={faFolderOpen} />
              </Button>
            </FlexRow>
            {renameError && (
              <div
                css={css`
                  color: var(--bs-danger);
                  font-size: 0.8em;
                  margin-top: 0.25rem;
                  margin-left: 0.5rem;
                `}
              >
                {t("mods.modOrderTab.detailsPane.renameFailed", {
                  error: commandErrorToString(renameError),
                })}
              </div>
            )}
          </FlexCol>
        </CardBody>
      </Card>

      {props.modinfo && (
        <Card>
          <CardHeader>
            {t("mods.modOrderTab.detailsPane.nexusmodsGroup")}
          </CardHeader>
          <CardBody>
            <FlexCol>
              <InfoLine label={t("mods.modOrderTab.detailsPane.author")}>
                {props.modinfo?.author}
              </InfoLine>
              <InfoLine
                label={t("mods.modOrderTab.detailsPane.latestVersion")}
                action={
                  <OverlayTrigger
                    placement="left"
                    overlay={
                      <Tooltip>
                        {t("mods.modOrderTab.detailsPane.setLatestVersion")}
                      </Tooltip>
                    }
                  >
                    <Button
                      variant="outline-primary"
                      size="sm"
                      aria-label={t(
                        "mods.modOrderTab.detailsPane.setLatestVersion",
                      )}
                      onClick={() => {
                        setMod((mod) => ({
                          ...mod,
                          version: props.modinfo?.version || mod.version,
                        }));
                      }}
                    >
                      <FontAwesomeIcon icon={faLocationCrosshairs} />
                    </Button>
                  </OverlayTrigger>
                }
              >
                {props.modinfo?.version}
              </InfoLine>
              {props.modfile && (
                <InfoLine
                  label={t("mods.modOrderTab.detailsPane.latestFileVersion")}
                  action={
                    <OverlayTrigger
                      placement="left"
                      overlay={
                        <Tooltip>
                          {t("mods.modOrderTab.detailsPane.setLatestVersion")}
                        </Tooltip>
                      }
                    >
                      <Button
                        variant="outline-primary"
                        size="sm"
                        aria-label={t(
                          "mods.modOrderTab.detailsPane.setLatestVersion",
                        )}
                        onClick={() => {
                          setMod((mod) => ({
                            ...mod,
                            version:
                              props.modfile?.latestFile?.version ||
                              props.modfile?.version ||
                              mod.version,
                          }));
                        }}
                      >
                        <FontAwesomeIcon icon={faLocationCrosshairs} />
                      </Button>
                    </OverlayTrigger>
                  }
                >
                  {props.modfile?.latestFile?.version || props.modfile?.version}
                </InfoLine>
              )}
              {mod.nexusFileId != undefined && (
                <InfoLine
                  label={t("mods.modOrderTab.detailsPane.fileId")}
                  action={
                    <OverlayTrigger
                      placement="left"
                      overlay={
                        <Tooltip>
                          {t("mods.modOrderTab.detailsPane.untrackFile")}
                        </Tooltip>
                      }
                    >
                      <Button
                        variant="outline-danger"
                        size="sm"
                        aria-label={t(
                          "mods.modOrderTab.detailsPane.untrackFile",
                        )}
                        onClick={() => {
                          setMod((mod) => ({
                            ...mod,
                            nexusFileId: null,
                          }));
                        }}
                      >
                        <FontAwesomeIcon icon={faXmark} />
                      </Button>
                    </OverlayTrigger>
                  }
                >
                  {mod.nexusFileId}
                </InfoLine>
              )}
              <FlexCol gap="8px" css={css`margin-top: 8px;`}>
                <Button
                  variant="secondary"
                  onClick={() => retrieveModInfo(mod.key).catch(console.error)}
                >
                  <FontAwesomeIcon icon={faDownload} />
                  &nbsp;
                  {t("mods.modOrderTab.detailsPane.downloadModInfo")}
                </Button>
                {!mod.nexusFileId && (
                  <Button
                    variant="secondary"
                    onClick={() => trackModFile(mod.key).catch(console.error)}
                  >
                    {t("mods.modOrderTab.detailsPane.trackFile")}
                  </Button>
                )}
              </FlexCol>
            </FlexCol>
          </CardBody>
        </Card>
      )}
    </FlexCol>
  );
}

export default function ModDetails() {
  const mods = useModsStore((store) => store.mods);
  const setMod = useModsStore((store) => store.setMod);
  const getModState = useModsStore((store) => store.getModState);
  const selectedModIndex = useModsStore((store) => store.getSelectedModIndex());
  const enableMod = useModsStore((store) => store.enableMod);
  const disableMod = useModsStore((store) => store.disableMod);
  const showNexusModsTitle = useSettingsStore(
    (store) => store.modManager.showNexusModsTitle,
  );
  const { modinfos, modfiles } = useModinfos();

  const mod = mods[selectedModIndex];
  const state = useMemo(() => getModState(mod.key), [mod.key, getModState]);
  // `ModInfoMap.get`/`ModFilesMap.get` only read the IDs parsed from the URL
  // (and `nexusFileId`), so the memos intentionally depend on those only:
  const modIds = useMemo(() => parseNexusModsUrl(mod.url), [mod.url]);
  const modinfo = useMemo(
    () => (modIds ? modinfos.get(modIds) : undefined),
    [modinfos, modIds],
  );
  const modfile = useMemo(
    () =>
      modIds && mod.nexusFileId
        ? modfiles.get({ ...modIds, fileId: mod.nexusFileId })
        : undefined,
    [modfiles, modIds, mod.nexusFileId],
  );
  const modImgSrc = modinfo?.pictureUrl;

  return (
    <FlexCol
      as="aside"
      noShrink
      css={css`
        width: 400px;
      `}
    >
      {modImgSrc && <PreviewImage src={modImgSrc} />}
      <StickyHeader
        mod={mod}
        modinfo={modinfo}
        showNexusModsTitle={showNexusModsTitle}
        enableMod={enableMod}
        disableMod={disableMod}
      />
      <Options
        key={mod.key}
        mod={mod}
        state={state}
        setMod={(value) => setMod(mod.key, value)}
        modinfo={modinfo}
        modfile={modfile}
      />
    </FlexCol>
  );
}
