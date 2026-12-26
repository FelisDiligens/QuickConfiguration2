import { FlexCol, Select } from "@/components/common";
import { useFileTranslations } from "@/lib/i18n/store";
import { ModalComponentProps } from "@/stores/modals";
import { animationsEnabled } from "@/utils";
import { css } from "@emotion/react";
import { useState } from "react";
import { Button, Form, Modal } from "react-bootstrap";
import { useTranslation } from "react-i18next";

export interface FillTranslationResult {
  key: string;
  openAfter: boolean;
}

export default function FillTranslationModal(
  props: ModalComponentProps<void, FillTranslationResult>,
) {
  const { t } = useTranslation();
  const fileTranslations = useFileTranslations();

  const [key, setKey] = useState(fileTranslations[0]?.key ?? "");
  const [openAfter, setOpenAfter] = useState(false);

  function onFill() {
    if (key === "") return;
    props.close({ key, openAfter });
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
          {t("settings.localization.modals.fillTranslation.title")}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <FlexCol gap="1rem">
          <span>
            {t("settings.localization.modals.fillTranslation.description")}
          </span>
          {fileTranslations.length === 0 ? (
            <span
              css={css`
                opacity: 0.7;
              `}
            >
              {t("settings.localization.modals.noFileTranslations")}
            </span>
          ) : (
            <>
              <Select
                label={t(
                  "settings.localization.modals.fillTranslation.translation",
                )}
                value={key}
                onChange={setKey}
              >
                {fileTranslations.map(({ key, name }) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </Select>
              <Form.Check id="fill-translation-open-after">
                <Form.Check.Input
                  checked={openAfter}
                  onChange={(ev) => setOpenAfter(ev.target.checked)}
                />
                <Form.Check.Label>
                  {t(
                    "settings.localization.modals.fillTranslation.openAfterFill",
                  )}
                </Form.Check.Label>
              </Form.Check>
            </>
          )}
        </FlexCol>
      </Modal.Body>
      <Modal.Footer>
        <Button
          variant="primary"
          onClick={onFill}
          disabled={fileTranslations.length === 0}
        >
          {t("settings.localization.modals.fillTranslation.fillButton")}
        </Button>
        <Button variant="secondary" onClick={props.cancel}>
          {t("common.cancel")}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
