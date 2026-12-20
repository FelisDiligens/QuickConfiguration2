import { type NexusModsEndorseStatus } from "@/commands/bindings";
import { IconProp } from "@fortawesome/fontawesome-svg-core";
import {
  faQuestionCircle,
  faThumbsDown,
  faThumbsUp,
} from "@fortawesome/free-solid-svg-icons";
import { useTranslation } from "react-i18next";
import { type DeploymentStatus } from "../useMappedMods";

type Translate = ReturnType<typeof useTranslation>["t"];

/**
 * Translates a deployment status. Single source of truth for the status
 * column and the row description in `ModTable`.
 */
export function getDeploymentStatusTranslation(
  deploymentStatus: DeploymentStatus,
  t: Translate,
): string {
  switch (deploymentStatus) {
    case "enabled":
      return t("mods.modOrderTab.table.rows.status.enabled");
    case "redeployPending":
      return t("mods.modOrderTab.table.rows.status.redeployPending");
    case "deployPending":
      return t("mods.modOrderTab.table.rows.status.deployPending");
    case "removePending":
      return t("mods.modOrderTab.table.rows.status.removePending");
    case "disabled":
      return t("mods.modOrderTab.table.rows.status.disabled");
  }
}

/** Display data of an endorsement status. */
export interface EndorsementDisplay {
  text: string;
  icon: IconProp | undefined;
  color: string;
  /** Sort rank of the endorsement column: Endorsed first, unendorsed last. */
  rank: number;
}

/**
 * Maps an endorsement status to its display data. Single source of truth for
 * the endorsement column, the row description and the column sort rank.
 */
export function getEndorsementDisplay(
  endorseStatus: NexusModsEndorseStatus | undefined,
  t: Translate,
): EndorsementDisplay {
  switch (endorseStatus) {
    case "Endorsed":
      return {
        text: t("mods.modOrderTab.table.rows.endorsed"),
        icon: faThumbsUp,
        color: "var(--bs-success) !important",
        rank: 0,
      };
    case "Abstained":
      return {
        text: t("mods.modOrderTab.table.rows.abstained"),
        icon: faThumbsDown,
        color: "var(--bs-danger) !important",
        rank: 1,
      };
    case "Undecided":
      return {
        text: t("mods.modOrderTab.table.rows.undecided"),
        icon: faQuestionCircle,
        color: "inherit",
        rank: 2,
      };
    default:
      return {
        text: "-/-",
        icon: undefined,
        color: "gray !important",
        rank: 3,
      };
  }
}
