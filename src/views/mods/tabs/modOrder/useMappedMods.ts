import {
  ManagedMod,
  ModInstallationState,
  NexusModsEndorseStatus,
} from "@/commands/bindings";
import useModinfos from "@/hooks/nexusmods/useModinfos";
import { useModsStore } from "@/stores/mods";
import { useSettingsStore } from "@/stores/settings";
import {
  determineLatestModVersion,
  isModInstallOutdated,
} from "@/utils/nexusmods";
import _ from "lodash";
import { Dispatch, SetStateAction, useCallback, useMemo } from "react";

type DeploymentStatus =
  | "enabled"
  | "redeployPending"
  | "deployPending"
  | "removePending"
  | "disabled";

export interface ModRowData extends ManagedMod {
  displayName: string;
  author?: string;
  latestVersion?: string;
  isOutdated: boolean;
  needsDeployment: boolean;
  deploymentStatus: DeploymentStatus;
  endorseStatus?: NexusModsEndorseStatus;
}

function getModStatus(
  mod: ManagedMod,
  state: ModInstallationState | undefined,
) {
  let needsDeployment = false;
  let deploymentStatus: DeploymentStatus = "enabled";
  if (mod.enabled && state) {
    if (mod.options.rootFolder !== state.rootFolder) {
      needsDeployment = true;
      deploymentStatus = "redeployPending";
    }
  }
  if (mod.enabled && !state) {
    deploymentStatus = "deployPending";
    needsDeployment = true;
  }
  if (!mod.enabled && state) {
    deploymentStatus = "removePending";
    needsDeployment = true;
  }
  if (!mod.enabled && !state) deploymentStatus = "disabled";
  return { deploymentStatus, needsDeployment };
}

export function useMappedMods() {
  const mods = useModsStore((store) => store.mods);
  const modStates = useModsStore((store) => store.state);
  const setMods = useModsStore((store) => store.setMods);

  const { modinfos, modfiles } = useModinfos();
  const showNexusModsTitle = useSettingsStore(
    (store) => store.modManager.showNexusModsTitle,
  );

  const modStateByKey = useMemo(
    () => new Map(modStates.map((state) => [state.key, state])),
    [modStates],
  );

  const mappedMods = useMemo(
    () =>
      mods.map((mod) => {
        const modinfo = modinfos.get(mod);
        const modfile = modfiles.get(mod);
        const state = modStateByKey.get(mod.key);
        const latestVersion = determineLatestModVersion({ modinfo, modfile });
        const isOutdated = isModInstallOutdated({ mod, modinfo, modfile });
        const { deploymentStatus, needsDeployment } = getModStatus(mod, state);
        return {
          ...mod,
          displayName:
            showNexusModsTitle && modinfo?.name ? modinfo.name : mod.title,
          author: modinfo?.author,
          latestVersion,
          isOutdated,
          needsDeployment,
          deploymentStatus,
          endorseStatus: modinfo?.endorseStatus,
        } satisfies ModRowData;
      }),
    [mods, modStateByKey, modinfos, modfiles, showNexusModsTitle],
  );

  const setMappedMods = useCallback<Dispatch<SetStateAction<ModRowData[]>>>(
    (value) => {
      const newMappedMods =
        typeof value === "function" ? value(mappedMods) : value;
      setMods(
        newMappedMods.map(
          (mappedMod) =>
            _.omit(
              mappedMod,
              "displayName",
              "author",
              "latestVersion",
              "isOutdated",
              "needsDeployment",
              "deploymentStatus",
              "endorseStatus",
            ) satisfies ManagedMod,
        ),
      );
    },
    [mappedMods, setMods],
  );

  return { mappedMods, setMappedMods };
}
