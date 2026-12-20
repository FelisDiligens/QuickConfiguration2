import { commands } from "@/commands/bindings";
import { commandErrorToString } from "@/commands/errors";
import Mods from "@/commands/mods";
import { addToast } from "@/hooks/useToasts";
import { windowCloseService } from "@/services/windowCloseService";
import { subscribeWithSelector, syncStore } from "@/utils/zustand";
import { t } from "i18next";
import { SetStateAction } from "jotai";
import _ from "lodash";
import { Dispatch } from "react";
import { create } from "zustand";
import { useProfilesStore } from "./profiles";
import { useSettingsStore } from "./settings";

export interface ResourceListStore {
  resources: string[];
  setResources: Dispatch<SetStateAction<string[]>>;
  addResource: (name: string) => void;
  removeResource: (name: string) => void;
}

export const useResourceListStore = create<ResourceListStore>()((set, get) => ({
  resources: [],
  setResources: (resources) =>
    typeof resources === "function"
      ? set({ resources: resources(get().resources) })
      : set({ resources }),
  addResource: (name) =>
    set({ resources: _(get().resources).push(name).uniq().value() }),
  removeResource: (name) =>
    set({ resources: get().resources.filter((resource) => resource !== name) }),
}));

/**
 * Identifies the ini file the current `resources` were loaded from.
 *
 * The resource list is read from the ini files cached by the Rust core (`ini_load`), not
 * from the profile's files directly. That cache is shared by all profiles, so remembering
 * where the current list came from is what tells a stale list apart from a loaded one.
 */
interface ResourceListSource {
  iniPath: string;
  iniPrefix: string;
  iniKey: string;
}

/** The ini the current `resources` were loaded from, if any. */
let loadedFrom: ResourceListSource | undefined;

/** Describes the ini the currently selected profile would load the list from. */
function getSelectedSource(): ResourceListSource | undefined {
  const iniPath = useProfilesStore.getState().getIniPath();
  const iniPrefix = useProfilesStore.getState().getIniPrefix();
  const iniKey = useSettingsStore.getState().modManager.resourceList;
  return iniPath && iniPrefix ? { iniPath, iniPrefix, iniKey } : undefined;
}

/**
 * Tells whether two sources point at the same ini.
 * @param a First source, usually the one the current resources were loaded from.
 * @param b Second source, usually the one a save would write to.
 */
function isSameSource(
  a: ResourceListSource | undefined,
  b: ResourceListSource | undefined,
) {
  if (!a || !b) return false;
  return (
    a.iniPath === b.iniPath &&
    a.iniPrefix === b.iniPrefix &&
    a.iniKey === b.iniKey
  );
}

export const resourceListStoreSync = syncStore(
  useResourceListStore,
  (set, get) => ({
    load: async () => {
      console.log("Loading resource list...");
      const source = getSelectedSource();
      const iniKey = useSettingsStore.getState().modManager.resourceList;
      const resources = await Mods.resourceList.loadFromIni(
        "Custom",
        "Archive",
        iniKey,
      );
      set({ resources });
      loadedFrom = source;
    },
    save: () => {
      const resources = get().resources;
      const iniKey = useSettingsStore.getState().modManager.resourceList;
      const bypassIniReadonly = useSettingsStore.getState().bypassIniReadonly;
      const modsPath = useProfilesStore.getState().getModsPath();
      const iniPath = useProfilesStore.getState().getIniPath();
      const iniPrefix = useProfilesStore.getState().getIniPrefix();
      // The captured paths name the ini these resources get written to, even if the profile
      // selection changes before the debounced save runs:
      const source =
        iniPath && iniPrefix ? { iniPath, iniPrefix, iniKey } : undefined;
      console.log(`Queueing saving of resource list: ${resources}`);
      return async () => {
        console.log(`Saving resource list: ${resources}`);
        if (!modsPath) throw new Error(t("mods.errors.unsetModsPath"));
        if (!iniPath || !iniPrefix)
          throw new Error(t("mods.errors.unsetIniPathOrIniPrefix"));
        // Never write a list into the ini of a profile it wasn't loaded from:
        if (!isSameSource(source, loadedFrom))
          throw new Error(t("mods.resourceListTab.errors.staleResourceList"));

        await Mods.resourceList.saveToIni(
          resources,
          "Custom",
          "Archive",
          iniKey,
        );
        await Mods.resourceList.saveToTextFile(resources, modsPath);
        await commands.iniSave(iniPath, iniPrefix, bypassIniReadonly);
      };
    },
    watch: (store) => store.resources,
    equals: _.isEqual,
    debounce: 5000,
  }),
);

resourceListStoreSync.onLoadResolved(() => {
  // `invalidate()` also notifies the load subscribers without having loaded anything:
  if (!resourceListStoreSync.getLoadState().hasLoaded) return;
  const resources = useResourceListStore.getState().resources;
  console.log(`Loaded resource list: ${resources}`);
});
resourceListStoreSync.onLoadRejected((error) => {
  console.error(`Failed to load resource list: ${commandErrorToString(error)}`);
});
resourceListStoreSync.onSaveRejected((error) => {
  console.error(`Failed to save resource list: ${commandErrorToString(error)}`);
  addToast({
    key: "resourcelist-store-save-failed",
    title: t("mods.resourceListTab.toasts.savingFailed"),
    text: t("common.error") + ": " + commandErrorToString(error),
    variant: "danger",
  });
});

// The list is read from the ini files cached by `ini_load`, so it must not be reloaded here:
// at this point the cache still holds the previous profile's ini. Invalidate instead and let
// `ResourceListBoundary` reload - it only renders after `IniBoundary` loaded the new ini.
subscribeWithSelector(
  useSettingsStore,
  (store) => store.modManager.resourceList,
  () => {
    resourceListStoreSync.invalidate();
  },
);

subscribeWithSelector(
  useProfilesStore,
  (store) => [store.getModsPath(), store.getIniPath(), store.getIniPrefix()],
  () => {
    resourceListStoreSync.invalidate();
  },
  { equalityFn: _.isEqual },
);

// Save on window close:
windowCloseService.subscribe(async () => {
  await resourceListStoreSync.flushSave();
});
