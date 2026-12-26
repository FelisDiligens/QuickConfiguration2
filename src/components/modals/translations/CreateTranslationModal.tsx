import {
  Entry,
  FlexCol,
  FlexRow,
  InfoOverlayTrigger,
  Select,
  useOverlayContainerRef,
} from "@/components/common";
import { useTranslationsStore } from "@/lib/i18n/store";
import { ModalComponentProps } from "@/stores/modals";
import { animationsEnabled } from "@/utils";
import { css } from "@emotion/react";
import { useState } from "react";
import { Button, Form, Modal } from "react-bootstrap";
import { useTranslation } from "react-i18next";

export interface CreateTranslationResult {
  key: string;
  name: string;
  author: string;
  baseKey: string;
  openAfter: boolean;
}

/** ISO language keys like "en", "de" or "pt-BR". No path separators allowed. */
const ISO_KEY_REGEX = /^[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*$/;

export default function CreateTranslationModal(
  props: ModalComponentProps<void, CreateTranslationResult>,
) {
  const { t } = useTranslation();
  const translations = useTranslationsStore((s) => s.translations);
  const overlayContainerRef = useOverlayContainerRef();

  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [author, setAuthor] = useState("");
  const [baseKey, setBaseKey] = useState("en");
  const [openAfter, setOpenAfter] = useState(false);

  const trimmedKey = key.trim();
  const keyExists = translations.some((t) => t.key === trimmedKey);
  const keyFormatInvalid = trimmedKey !== "" && !ISO_KEY_REGEX.test(trimmedKey);
  const keyInvalid = trimmedKey === "" || keyFormatInvalid || keyExists;
  const formInvalid = name.trim() === "" || author.trim() === "" || keyInvalid;

  function onCreate() {
    if (formInvalid) return;
    props.close({
      key: trimmedKey,
      name: name.trim(),
      author: author.trim(),
      baseKey,
      openAfter,
    });
  }

  return (
    <Modal
      show={props.isOpen}
      onHide={props.cancel}
      animation={animationsEnabled}
      backdrop="static"
      centered
    >
      <Modal.Header closeButton>
        <Modal.Title>
          {t("settings.localization.modals.createTranslation.title")}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div ref={overlayContainerRef}>
          <FlexCol gap="1rem">
            <Entry
              label={t(
                "settings.localization.modals.createTranslation.languageName",
              )}
              value={name}
              onChange={setName}
            />
            <FlexCol gap="0.25rem">
              <FlexRow center gap="0.5rem">
                <Entry
                  label={t(
                    "settings.localization.modals.createTranslation.isoKey",
                  )}
                  value={key}
                  onChange={setKey}
                  isInvalid={keyFormatInvalid || keyExists}
                />
                <InfoOverlayTrigger container={overlayContainerRef}>
                  {t(
                    "settings.localization.modals.createTranslation.isoKeyExplanation",
                  )}
                </InfoOverlayTrigger>
              </FlexRow>
              {keyExists && (
                <span
                  css={css`
                    color: var(--bs-danger);
                    font-size: 0.875em;
                  `}
                >
                  {t(
                    "settings.localization.modals.createTranslation.isoKeyTaken",
                    { key: trimmedKey },
                  )}
                </span>
              )}
              {keyFormatInvalid && (
                <span
                  css={css`
                    color: var(--bs-danger);
                    font-size: 0.875em;
                  `}
                >
                  {t(
                    "settings.localization.modals.createTranslation.isoKeyInvalid",
                  )}
                </span>
              )}
            </FlexCol>
            <Entry
              label={t("settings.localization.modals.createTranslation.author")}
              value={author}
              onChange={setAuthor}
            />
            <FlexCol gap="0.25rem">
              <Select
                label={t(
                  "settings.localization.modals.createTranslation.baseTranslation",
                )}
                value={baseKey}
                onChange={setBaseKey}
              >
                {translations.map(({ key, name }) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </Select>
              <span
                css={css`
                  opacity: 0.7;
                  font-size: 0.875em;
                `}
              >
                {t(
                  "settings.localization.modals.createTranslation.baseTranslationSubtitle",
                )}
              </span>
            </FlexCol>
            <Form.Check id="create-translation-open-after">
              <Form.Check.Input
                checked={openAfter}
                onChange={(ev) => setOpenAfter(ev.target.checked)}
              />
              <Form.Check.Label>
                {t(
                  "settings.localization.modals.createTranslation.openAfterCreate",
                )}
              </Form.Check.Label>
            </Form.Check>
          </FlexCol>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="primary" onClick={onCreate} disabled={formInvalid}>
          {t("settings.localization.modals.createTranslation.createButton")}
        </Button>
        <Button variant="secondary" onClick={props.cancel}>
          {t("common.abort")}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
