import { FlexCol, Select } from "@/components/common";
import { useFileTranslations } from "@/lib/i18n/store";
import { ModalComponentProps } from "@/stores/modals";
import { animationsEnabled } from "@/utils";
import { css } from "@emotion/react";
import { useState } from "react";
import { Button, Modal } from "react-bootstrap";
import { useTranslation } from "react-i18next";

export default function EditTranslationModal(
  props: ModalComponentProps<void, string>,
) {
  const { t } = useTranslation();
  const fileTranslations = useFileTranslations();

  const [key, setKey] = useState(fileTranslations[0]?.key ?? "");

  function onEdit() {
    if (key === "") return;
    props.close(key);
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
          {t("settings.localization.modals.editTranslation.title")}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <FlexCol gap="1rem">
          <span>
            {t("settings.localization.modals.editTranslation.description")}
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
            <Select
              label={t(
                "settings.localization.modals.editTranslation.translation",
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
          )}
        </FlexCol>
      </Modal.Body>
      <Modal.Footer>
        <Button
          variant="primary"
          onClick={onEdit}
          disabled={fileTranslations.length === 0}
        >
          {t("settings.localization.modals.editTranslation.editButton")}
        </Button>
        <Button variant="secondary" onClick={props.cancel}>
          {t("common.cancel")}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
