import { useModsStore } from "@/stores/mods";

export function enableMod(key: string) {
  useModsStore.getState().enableMod(key);
}

export function disableMod(key: string) {
  useModsStore.getState().disableMod(key);
}

export function disableAllMods() {
  useModsStore.getState().disableAllMods();
}

export function selectModByKey(key: string) {
  useModsStore.getState().selectModByKey(key);
}
