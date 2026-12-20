import {
  ManagedMod,
  ModInstallationState,
  NexusModsEndorseStatus,
} from "@/commands/bindings";
import useModinfos from "@/hooks/nexusmods/useModinfos";
import { useStableRows } from "@/hooks/useStableRows";
import { useModsStore } from "@/stores/mods";
import { useSettingsStore } from "@/stores/settings";
import {
  determineLatestModVersion,
  isModInstallOutdated,
} from "@/utils/nexusmods";
import { Dispatch, SetStateAction, useCallback, useMemo } from "react";

export type DeploymentStatus =
  | "enabled"
  | "redeployPending"
  | "deployPending"
  | "removePending"
  | "disabled";

export interface ModRowData {
  mod: ManagedMod;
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

/**
 * Number of enabled mods, i.e. the state of the "enable all" header checkbox.
 *
 * The checkbox subscribes to this itself instead of receiving it from
 * `ModTable`: as a prop it had to be part of the `columns` memo, so toggling
 * a single mod rebuilt the columns and with them every row of the table.
 *
 * @returns How many mods are currently enabled
 */
export function useEnabledModCount(): number {
  return useModsStore(
    (store) => store.mods.filter((mod) => mod.enabled).length,
  );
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

  const candidates = useMemo<ModRowData[]>(
    () =>
      mods.map((mod) => {
        const modinfo = modinfos.get(mod);
        const modfile = modfiles.get(mod);
        const state = modStateByKey.get(mod.key);
        const latestVersion = determineLatestModVersion({ modinfo, modfile });
        const isOutdated = isModInstallOutdated({ mod, modinfo, modfile });
        const { deploymentStatus, needsDeployment } = getModStatus(mod, state);
        return {
          mod,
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

  // Reuse row objects whose mod and derived fields are unchanged, so the
  // memoized table rows skip re-rendering on reorders and unrelated store
  // updates (a reorder alone would otherwise re-render every row):
  const mappedMods = useStableRows(candidates, (row) => row.mod.key);

  const setMappedMods = useCallback<Dispatch<SetStateAction<ModRowData[]>>>(
    (value) => {
      const newMappedMods =
        typeof value === "function" ? value(mappedMods) : value;
      setMods(newMappedMods.map((mappedMod) => mappedMod.mod));
    },
    [mappedMods, setMods],
  );

  return { mappedMods, setMappedMods };
}
