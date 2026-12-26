import { commands, Theme } from "@/commands/bindings";
import { AnyError, commandErrorToString } from "@/commands/errors";
import {
  AccordionRow,
  ButtonRow,
  ComboRow,
  FlexCol,
  FlexRow,
  InfoRow,
  PageAlert,
  PageContainer,
  PageErrorAlert,
  PageTitle,
  PreferencesGroup,
  RadioRow,
  RadioRowGroup,
  SwitchRow,
} from "@/components/common";
import CreateTranslationModal from "@/components/modals/translations/CreateTranslationModal";
import EditTranslationModal from "@/components/modals/translations/EditTranslationModal";
import FillTranslationModal from "@/components/modals/translations/FillTranslationModal";
import { useTranslationUpdateState } from "@/hooks/translations";
import { useUpdateCheckState } from "@/hooks/updater";
import { openModal } from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import { urls } from "@/info";
import { useTranslationsStore } from "@/lib/i18n/store";
import { translationUpdateService } from "@/services/translations";
import { updaterService } from "@/services/updater";
import { useProfilesStore } from "@/stores/profiles";
import { useSettingsStore } from "@/stores/settings";
import { css } from "@emotion/react";
import {
  faArrowsRotate,
  faArrowUpRightFromSquare,
  faChevronRight,
  faDownload,
  faFileCirclePlus,
  faFileLines,
  faFilePen,
  faFolderOpen,
  faInfoCircle,
  faRefresh,
  faTriangleExclamation,
  faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { open } from "@tauri-apps/plugin-shell";
import { useEffect, useState } from "react";
import { ListGroup, Spinner } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

export default function SettingsView() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  /* Settings store */
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const useGameCursor = useSettingsStore((s) => s.useGameCursor);
  const setUseGameCursor = useSettingsStore((s) => s.setUseGameCursor);
  const language = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const fetchServerStatusOnStart = useSettingsStore(
    (s) => s.fetchServerStatusOnStart,
  );
  const setFetchServerStatusOnStart = useSettingsStore(
    (s) => s.setFetchServerStatusOnStart,
  );
  const checkForUpdatesOnStart = useSettingsStore(
    (s) => s.checkForUpdatesOnStart,
  );
  const setCheckForUpdatesOnStart = useSettingsStore(
    (s) => s.setCheckForUpdatesOnStart,
  );
  const downloadTranslationsOnStart = useSettingsStore(
    (s) => s.downloadTranslationsOnStart,
  );
  const setDownloadTranslationsOnStart = useSettingsStore(
    (s) => s.setDownloadTranslationsOnStart,
  );
  const quitOnGameLaunch = useSettingsStore((s) => s.quitOnGameLaunch);
  const setQuitOnGameLaunch = useSettingsStore((s) => s.setQuitOnGameLaunch);
  const bypassIniReadonly = useSettingsStore(
    (store) => store.bypassIniReadonly,
  );
  const setBypassIniReadonly = useSettingsStore(
    (store) => store.setBypassIniReadonly,
  );
  const migratedFromV1 = useSettingsStore((s) => s.migratedFromV1);
  const setMigrationDismissed = useSettingsStore(
    (s) => s.setMigrationDismissed,
  );

  /* INI read-only state */
  const iniPath = useProfilesStore((store) => store.getIniPath());
  const iniPrefix = useProfilesStore((store) => store.getIniPrefix());
  const [iniAreReadOnly, _setIniAreReadOnly] = useState(false);
  const iniSetReadOnly = async (readonly: boolean) => {
    try {
      const iniPath = useProfilesStore.getState().getIniPath();
      const iniPrefix = useProfilesStore.getState().getIniPrefix();
      if (!iniPath || !iniPrefix)
        throw new Error(t("mods.errors.unsetIniPathOrIniPrefix"));

      await commands.iniSetReadOnly(iniPath, iniPrefix, readonly);
      _setIniAreReadOnly(readonly);
    } catch (error) {
      addToast({
        key: "ini-set-read-only-failed",
        title: t("errors.anErrorOccurred"),
        text:
          t("common.error") + ": " + commandErrorToString(error as AnyError),
        variant: "danger",
      });
    }
  };
  useEffect(() => {
    if (iniPath && iniPrefix)
      commands
        .iniAreReadOnly(iniPath, iniPrefix)
        .then(_setIniAreReadOnly)
        .catch(console.error);
  }, [iniPath, iniPrefix]);

  /* Translations store and actions */
  const translations = useTranslationsStore((s) => s.translations);
  const translationsLoadState = {
    parseErrors: useTranslationsStore((s) => s.parseErrors),
    error: useTranslationsStore((s) => s.error),
    isPending: useTranslationsStore((s) => s.isPending),
  };
  const translationsDownloadState = useTranslationUpdateState();
  const loadTranslations = useTranslationsStore((s) => s.loadTranslations);
  const storeCreateTranslation = useTranslationsStore(
    (s) => s.createTranslation,
  );
  const storeFillTranslation = useTranslationsStore((s) => s.fillTranslation);

  const translationsPending =
    translationsLoadState.isPending || translationsDownloadState.isPending;

  const downloadTranslations = () => {
    translationUpdateService
      .update()
      .then((newTranslations) => {
        if (newTranslations == null) return;
        if (newTranslations.length > 0) {
          addToast({
            title: t("updates.toasts.translationsDownloaded"),
            text: t("updates.toasts.translationsDownloadedText", {
              count: newTranslations.length,
              files: newTranslations.join(", "),
            }),
            variant: "success",
          });
        } else {
          addToast({ title: t("updates.toasts.noTranslationsDownloaded") });
        }
      })
      .catch(console.error);
  };

  const createTranslation = async () => {
    const result = await openModal(CreateTranslationModal, undefined);
    if (!result) return;
    try {
      const fileName = await storeCreateTranslation(
        result.key,
        result.name,
        result.author,
        result.baseKey,
      );
      addToast({
        title: t("common.success"),
        text: t("settings.localization.translationCreated", {
          file: fileName,
        }),
        variant: "success",
      });
      if (result.openAfter) await commands.openTranslationFile(result.key);
    } catch (error) {
      addToast({
        key: "create-translation-failed",
        title: t("errors.anErrorOccurred"),
        text:
          t("common.error") + ": " + commandErrorToString(error as AnyError),
        variant: "danger",
      });
    }
  };

  const fillTranslation = async () => {
    const result = await openModal(FillTranslationModal, undefined);
    if (!result) return;
    try {
      const fileName = await storeFillTranslation(result.key);
      addToast({
        title: t("common.success"),
        text: t("settings.localization.translationFilled", {
          file: fileName,
        }),
        variant: "success",
      });
      if (result.openAfter) await commands.openTranslationFile(result.key);
    } catch (error) {
      addToast({
        key: "fill-translation-failed",
        title: t("errors.anErrorOccurred"),
        text:
          t("common.error") + ": " + commandErrorToString(error as AnyError),
        variant: "danger",
      });
    }
  };

  const editTranslation = async () => {
    const key = await openModal(EditTranslationModal, undefined);
    if (!key) return;
    commands.openTranslationFile(key).catch((error) =>
      addToast({
        key: "edit-translation-failed",
        title: t("errors.anErrorOccurred"),
        text:
          t("common.error") + ": " + commandErrorToString(error as AnyError),
        variant: "danger",
      }),
    );
  };

  const openTranslationsFolder = () => {
    commands.openSpecialPath("AppTranslationsFolder").catch((error) =>
      addToast({
        key: "open-translations-folder-failed",
        title: t("errors.anErrorOccurred"),
        text:
          t("common.error") + ": " + commandErrorToString(error as AnyError),
        variant: "danger",
      }),
    );
  };

  const openTranslationGuide = () => {
    open(urls.wiki.pages.translations).catch(console.error);
  };

  /* Updater state */
  const {
    version: newVersion,
    isPending: updateCheckPending,
    error: updateCheckError,
  } = useUpdateCheckState();

  return (
    <PageContainer>
      <PageTitle>{t("settings.title")}</PageTitle>
      <div>
        {migratedFromV1 && !migratedFromV1.dismissed && (
          <PageAlert variant="secondary">
            <FontAwesomeIcon icon={faInfoCircle} />
            &nbsp;&nbsp;
            <span>
              {t("settings.migrationInfo", {
                ...migratedFromV1,
                date: new Date(migratedFromV1.date),
                formatParams: {
                  date: {
                    year: "numeric",
                    month: "numeric",
                    day: "numeric",
                    hour: "numeric",
                    minute: "numeric",
                  },
                },
              })}
              &nbsp;
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setMigrationDismissed(true);
                }}
              >
                {t("settings.dismissMigrationInfo")}
              </a>
            </span>
          </PageAlert>
        )}
        {translationsLoadState.error && (
          <PageErrorAlert reason={translationsLoadState.error} />
        )}
        {translationsDownloadState.error && (
          <PageErrorAlert reason={translationsDownloadState.error} />
        )}
        {translationsLoadState.parseErrors.length > 0 &&
          translationsLoadState.parseErrors.map((error) => (
            <PageAlert key={error.key} variant="danger">
              <FlexRow>
                <span>
                  <b>
                    {t("settings.localization.couldNotLoadTranslation", {
                      file: error.fileName,
                    })}
                  </b>
                  &nbsp;
                  {error.message}
                </span>
              </FlexRow>
            </PageAlert>
          ))}
        <PreferencesGroup title={t("settings.localization.title")}>
          {translationsPending && (
            <ListGroup.Item>
              <FlexRow center gap="1rem" css={css`padding: 10px 0;`}>
                <FlexCol noGrow noShrink>
                  <Spinner animation="border" role="status">
                    <span className="visually-hidden">
                      {t("common.loading")}
                    </span>
                  </Spinner>
                </FlexCol>
                <FlexCol>
                  {translationsDownloadState.isPending
                    ? t("settings.localization.downloadingTranslations")
                    : t("settings.localization.loadingTranslations")}
                </FlexCol>
              </FlexRow>
            </ListGroup.Item>
          )}
          {!translationsPending && translations && (
            <ComboRow
              title={t("settings.localization.language")}
              value={language || undefined}
              onChange={setLanguage}
            >
              {translations.map(({ key, name }) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </ComboRow>
          )}
          <AccordionRow
            collapsedLabel={t("common.showMore")}
            expandedLabel={t("common.showLess")}
          >
            <ButtonRow
              onClick={() => downloadTranslations()}
              disabled={translationsPending}
            >
              <FontAwesomeIcon icon={faDownload} />
              <span css={css`margin-left: 10px;`}>
                {t("settings.localization.downloadTranslationsButton")}
              </span>
            </ButtonRow>
            <ButtonRow
              onClick={() => loadTranslations()}
              disabled={translationsPending}
            >
              <FontAwesomeIcon icon={faRefresh} />
              <span css={css`margin-left: 10px;`}>
                {t("settings.localization.reloadTranslationsButton")}
              </span>
            </ButtonRow>
            <ButtonRow
              onClick={() => createTranslation()}
              disabled={translationsPending}
            >
              <FontAwesomeIcon icon={faFileCirclePlus} />
              <span css={css`margin-left: 10px;`}>
                {t("settings.localization.createTranslationButton")}
              </span>
            </ButtonRow>
            <ButtonRow
              onClick={() => fillTranslation()}
              disabled={translationsPending}
            >
              <FontAwesomeIcon icon={faWandMagicSparkles} />
              <span css={css`margin-left: 10px;`}>
                {t("settings.localization.fillTranslationButton")}
              </span>
            </ButtonRow>
            <ButtonRow
              onClick={() => editTranslation()}
              disabled={translationsPending}
            >
              <FontAwesomeIcon icon={faFilePen} />
              <span css={css`margin-left: 10px;`}>
                {t("settings.localization.editTranslationButton")}
              </span>
            </ButtonRow>
            <ButtonRow onClick={() => openTranslationsFolder()}>
              <FontAwesomeIcon icon={faFolderOpen} />
              <span css={css`margin-left: 10px;`}>
                {t("settings.localization.openTranslationsFolderButton")}
              </span>
            </ButtonRow>
            <ButtonRow onClick={() => openTranslationGuide()}>
              <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
              <span css={css`margin-left: 10px;`}>
                {t("settings.localization.openTranslationGuideButton")}
              </span>
            </ButtonRow>
          </AccordionRow>
        </PreferencesGroup>

        <PreferencesGroup title={t("settings.theme.title")}>
          <RadioRowGroup
            name="theme"
            value={theme}
            onChange={(id) => setTheme(id as Theme)}
          >
            <RadioRow title={t("settings.theme.light")} id="light" />
            <RadioRow title={t("settings.theme.dark")} id="dark" />
            <RadioRow
              title={t("settings.theme.system")}
              subtitle={t("common.autoDetect")}
              id="system"
            />
          </RadioRowGroup>
        </PreferencesGroup>

        <PreferencesGroup title={t("settings.appearance.title")}>
          <SwitchRow
            title={t("settings.appearance.useGameCursor")}
            checked={useGameCursor}
            onChange={setUseGameCursor}
          />
        </PreferencesGroup>

        <PreferencesGroup title={t("settings.behavior.title")}>
          <SwitchRow
            title={t("settings.behavior.quitOnGameLaunch")}
            subtitle={t("settings.behavior.quitOnGameLaunchSubtitle")}
            checked={quitOnGameLaunch}
            onChange={setQuitOnGameLaunch}
          />
          <SwitchRow
            title={t("settings.behavior.fetchServerStatusOnStart")}
            subtitle={t("settings.behavior.fetchServerStatusOnStartSubtitle")}
            checked={fetchServerStatusOnStart}
            onChange={setFetchServerStatusOnStart}
          />
          <SwitchRow
            title={t("settings.behavior.checkForUpdates")}
            subtitle={t("settings.behavior.checkForUpdatesSubtitle")}
            checked={checkForUpdatesOnStart}
            onChange={setCheckForUpdatesOnStart}
          />
          <SwitchRow
            title={t("settings.behavior.downloadTranslations")}
            subtitle={t("settings.behavior.downloadTranslationsSubtitle")}
            checked={downloadTranslationsOnStart}
            onChange={setDownloadTranslationsOnStart}
          />
        </PreferencesGroup>

        <PreferencesGroup title={t("settings.ini.title")}>
          <SwitchRow
            title={t("settings.ini.readonly")}
            subtitle={t("settings.ini.readonlySubtitle")}
            checked={iniAreReadOnly}
            onChange={iniSetReadOnly}
          />
          <SwitchRow
            title={t("settings.ini.bypassReadonly")}
            subtitle={t("settings.ini.bypassReadonlySubtitle")}
            checked={bypassIniReadonly}
            onChange={setBypassIniReadonly}
          />
        </PreferencesGroup>

        <PreferencesGroup title={t("settings.updates.title")}>
          {updateCheckPending && (
            <InfoRow>
              <FlexRow
                center
                gap="1rem"
                css={css`padding-top: 3px; padding-bottom: 3px;`}
              >
                <FlexCol noGrow noShrink>
                  <Spinner animation="border" role="status">
                    <span className="visually-hidden">
                      {t("common.loading")}
                    </span>
                  </Spinner>
                </FlexCol>
                <FlexCol>{t("common.loading")}</FlexCol>
              </FlexRow>
            </InfoRow>
          )}
          {updateCheckError && (
            <InfoRow
              title={t("settings.updates.checkFailed")}
              icon={faTriangleExclamation}
            >
              {commandErrorToString(updateCheckError)}
            </InfoRow>
          )}
          {newVersion && (
            <InfoRow
              title={t("settings.updates.updateAvailable")}
              icon={faInfoCircle}
            >
              {newVersion}
            </InfoRow>
          )}
          {!newVersion && (
            <ButtonRow center onClick={() => updaterService.check()}>
              <FontAwesomeIcon icon={faArrowsRotate} />
              <span css={css`margin-left: 10px;`}>
                {t("settings.updates.checkButton")}
              </span>
            </ButtonRow>
          )}
          {newVersion && (
            <ButtonRow
              center
              onClick={() => updaterService.downloadAndInstall()}
            >
              <FontAwesomeIcon icon={faDownload} />
              <span css={css`margin-left: 10px;`}>
                {t("settings.updates.downloadAndInstall")}
              </span>
            </ButtonRow>
          )}
        </PreferencesGroup>

        <PreferencesGroup title={t("settings.debug.title")}>
          <ButtonRow
            center
            onClick={() => commands.openLogFile().catch(console.error)}
          >
            <FontAwesomeIcon icon={faFileLines} />
            <span css={css`margin-left: 10px;`}>
              {t("settings.debug.openLogButton")}
            </span>
          </ButtonRow>
        </PreferencesGroup>

        <PreferencesGroup
          title={t("settings.profiles.title")}
          subtitle={t("settings.profiles.subtitle")}
        >
          <ButtonRow
            onClick={() => navigate("/profiles")}
            iconRight={<FontAwesomeIcon icon={faChevronRight} />}
          >
            {t("settings.profiles.goToProfiles")}
          </ButtonRow>
        </PreferencesGroup>
      </div>
    </PageContainer>
  );
}

// Stub for React Router v6
export const Component: React.FC = SettingsView;
Component.displayName = "SettingsView";
