import {
  nexusmodsStoreModinfoSync,
  useNexusModsStore,
} from "@/stores/nexusmods";
import { useSyncLoadState, useSyncSaveState } from "@/utils/zustand";
import { useEffect } from "react";

export default function useModinfos(fetchImmediately = true) {
  const loadState = useSyncLoadState(nexusmodsStoreModinfoSync);
  const saveState = useSyncSaveState(nexusmodsStoreModinfoSync);
  const modinfos = useNexusModsStore((store) => store.modinfos);
  const modfiles = useNexusModsStore((store) => store.modfiles);

  // Automatically loading mod info (read the load state non-reactively so this
  // only runs on mount, not on every load state change):
  useEffect(() => {
    if (!nexusmodsStoreModinfoSync.getLoadState().hasLoaded && fetchImmediately)
      nexusmodsStoreModinfoSync.load().catch(console.error);
  }, [fetchImmediately]);

  const error = loadState.error || saveState.error;
  const isPending =
    !loadState.hasLoaded || loadState.isPending || saveState.isPending;

  return {
    modinfos,
    modfiles,
    error,
    isPending,
  };
}
