import { ManagedMod } from "@/commands/bindings";
import Mods from "@/commands/mods";
import NexusMods from "@/commands/nexusmods";
import { LoadingModalData } from "@/components/modals/LoadingModal";
import { modsStoreSync, useModsStore } from "@/stores/mods";
import {
  nexusmodsStoreModinfoSync,
  useNexusModsStore,
} from "@/stores/nexusmods";
import { useProfilesStore } from "@/stores/profiles";
import { Nullish } from "@/types";
import {
  NexusModsModFileIds,
  NexusModsModIds,
  parseNexusModsUrl,
} from "@/utils/nexusmods";
import { t } from "i18next";
import { downloadService } from "./downloads";

/** Retrieve info for given mod */
export async function retrieveModinfo(
  apiKey: string,
  gameDomain: string,
  gameScopedId: number,
  fileId?: Nullish<number>,
) {
  // Retrieve info:
  const modinfo = await NexusMods.api.retrieveModinfo(
    apiKey,
    gameDomain,
    gameScopedId,
  );

  // Update store:
  useNexusModsStore.getState().addOrUpdateModinfo(modinfo);

  // Retrieve file info if file id is given:
  let modfile = undefined;
  if (fileId != undefined) {
    modfile = await NexusMods.api.getModFile(
      apiKey,
      gameDomain,
      gameScopedId,
      fileId,
    );

    // Update store:
    useNexusModsStore.getState().addOrUpdateModfile(modfile);
  }

  return { modinfo, modfile };
}

/** Endorse mod */
export async function endorse(
  apiKey: string,
  gameDomain: string,
  gameScopedId: number,
  modVersion: string,
) {
  if (!modVersion) throw new Error("Version string is empty");

  // Endorse mod:
  await NexusMods.api.endorse(apiKey, gameDomain, gameScopedId, modVersion);

  // Update status in store, assuming the API call was successful since it didn't throw an error:
  useNexusModsStore
    .getState()
    .setEndorseStatus({ gameDomain, gameScopedId }, "Endorsed");
}

/** Abstain from endorsing mod */
export async function abstain(
  apiKey: string,
  gameDomain: string,
  gameScopedId: number,
  modVersion: string,
) {
  if (!modVersion) throw new Error("Version string is empty");

  // Abstain mod:
  await NexusMods.api.abstain(apiKey, gameDomain, gameScopedId, modVersion);

  // Update status in store, assuming the API call was successful since it didn't throw an error:
  useNexusModsStore
    .getState()
    .setEndorseStatus({ gameDomain, gameScopedId }, "Abstained");
}

/** Retrieve info for all mods */
export async function retrieveModInfoAll(
  apiKey: string,
  mods: ManagedMod[],
  onUpdate?: (data: LoadingModalData) => void,
) {
  console.log(`Retrieving info for ${mods.length} mods.`);
  if (onUpdate)
    onUpdate({ label: t("mods.modOrderTab.progress.retrievingInfoForMods") });

  let retrievedCount = 0;
  for (const [i, mod] of mods.entries()) {
    // Emit progress:
    if (onUpdate)
      onUpdate({
        label: t("mods.modOrderTab.progress.retrievingInfoForModXofY", {
          currentMod: i + 1,
          totalMods: mods.length,
          modTitle: mod.title,
        }),
        progress: (i / mods.length) * 100,
      });

    // Skip mods without a URL:
    if (!mod.url) continue;

    // Extract IDs from the URL:
    const ids = parseNexusModsUrl(mod.url);
    if (!ids) {
      // If a single mod has an invalid URL, don't stop here. Log and move on:
      console.warn(
        `Couldn't retrieve infos for mod '${mod.title}'. Couldn't extract IDs from URL: '${mod.url}'`,
      );
      continue;
    }

    // Fail if any of the two API requests (general mod info and mod files) fails:
    await retrieveModinfo(
      apiKey,
      ids.gameDomain,
      ids.gameScopedId,
      mod.nexusFileId,
    );
    retrievedCount++;
  }
  return { retrievedCount };
}

/** Endorse all mods */
export async function endorseAll(
  apiKey: string,
  mods: ManagedMod[],
  onUpdate?: (data: LoadingModalData) => void,
) {
  console.log(`Retrieving info for ${mods.length} mods.`);
  if (onUpdate)
    onUpdate({ label: t("mods.modOrderTab.progress.retrievingInfoForMods") });

  let endorsedCount = 0;
  for (const [i, mod] of mods.entries()) {
    // Emit progress:
    if (onUpdate)
      onUpdate({
        label: t("mods.modOrderTab.progress.endorsingModXofY", {
          currentMod: i + 1,
          totalMods: mods.length,
          modTitle: mod.title,
        }),
        progress: (i / mods.length) * 100,
      });

    // Skip mods without a URL or version:
    if (!mod.url || !mod.version) continue;

    // Extract IDs from the URL:
    const ids = parseNexusModsUrl(mod.url);
    if (!ids) {
      // If a single mod has an invalid URL, don't stop here. Log and move on:
      console.warn(
        `Couldn't endorse mod '${mod.title}'. Couldn't extract IDs from URL: '${mod.url}'`,
      );
      continue;
    }

    // Endorse mod:
    await endorse(apiKey, ids.gameDomain, ids.gameScopedId, mod.version);

    endorsedCount++;
  }
  return { endorsedCount };
}

const modIdsToKey = (ids: NexusModsModIds) =>
  `${ids.gameDomain}/${ids.gameScopedId}`;

const modFileIdsToKey = (ids: NexusModsModFileIds) =>
  `${ids.gameDomain}/${ids.gameScopedId}/${ids.fileId}`;

/**
 * Collects all used/referenced mod and file IDs from installed mods and downloaded files
 * and removes all metadata that is not used/referenced to reduce file size of `nexusmods/mods.json`.
 */
export async function cleanupUnusedMetadata() {
  console.log("[cleanupUnusedMetadata] Cleaning up now...");

  const usedModIds = new Set<string>();
  const usedFileIds = new Set<string>();

  // Look through all installed mods (assuming the state is up-to-date)
  // and adding all ids to the two sets:
  const mods = useModsStore.getState().mods; // up-to-date if loaded through ModsBoundary
  for (const mod of mods) {
    const ids = parseNexusModsUrl(mod.url);
    if (!ids) continue;
    const fileId = mod.nexusFileId;

    usedModIds.add(modIdsToKey(ids));
    if (fileId != null)
      usedFileIds.add(
        modFileIdsToKey({
          ...ids,
          fileId,
        }),
      );
  }

  // Look through all installed mods for the remaining profiles,
  // loading them concurrently:
  const currentProfileKey = useProfilesStore.getState().selected;
  const remainingProfiles = useProfilesStore
    .getState()
    .profiles.filter((profile) => profile.key !== currentProfileKey);
  const remainingMods = await Promise.all(
    remainingProfiles.map((profile) => Mods.metadata.load(profile.modsPath)),
  );
  for (const mods of remainingMods) {
    if (!mods) continue;
    for (const mod of mods.mods) {
      const ids = parseNexusModsUrl(mod.url);
      if (!ids) continue;
      const fileId = mod.nexusFileId;

      usedModIds.add(modIdsToKey(ids));
      if (fileId != null)
        usedFileIds.add(
          modFileIdsToKey({
            ...ids,
            fileId,
          }),
        );
    }
  }

  // Look through all finished downloads (assuming the state is up-to-date)
  // and adding all ids to the two sets:
  const downloads = downloadService.getDownloads(); // up-to-date if downloadService.load was called in the ctor
  for (const download of downloads) {
    if (!download.source?.nexusMods) continue;
    const ids = download.source.nexusMods;
    const fileId = download.source.nexusMods.fileId;

    usedModIds.add(modIdsToKey(ids));
    usedFileIds.add(
      modFileIdsToKey({
        ...ids,
        fileId,
      }),
    );
  }

  // Look through all ongoing downloads and adding all ids to the two sets:
  const ongoingDownloads = downloadService.getOngoingDownloads(); // stays up-to-date if in the short period of time another download isn't added to the list
  for (const download of ongoingDownloads) {
    if (!download.source?.nexusMods) continue;
    const ids = download.source.nexusMods;
    const fileId = download.source.nexusMods.fileId;

    usedModIds.add(modIdsToKey(ids));
    usedFileIds.add(
      modFileIdsToKey({
        ...ids,
        fileId,
      }),
    );
  }

  // Look through modinfos collected via API and remove unused metadata:
  let removedModinfos = 0;
  const modinfos = useNexusModsStore.getState().modinfos.clone();
  for (const info of modinfos.toArray()) {
    if (!usedModIds.has(modIdsToKey(info))) {
      modinfos.delete(info);
      removedModinfos++;
    }
  }
  useNexusModsStore.getState().setModinfoMap(modinfos);

  // Look through modfiles collected via API and remove unused metadata:
  let removedModfiles = 0;
  const modfiles = useNexusModsStore.getState().modfiles.clone();
  for (const file of modfiles.toArray()) {
    if (!usedFileIds.has(modFileIdsToKey(file))) {
      modfiles.delete(file);
      removedModfiles++;
    }
  }
  useNexusModsStore.getState().setModfilesMap(modfiles);

  console.log(
    `[cleanupUnusedMetadata] Removed ${removedModinfos} mod infos and ${removedModfiles} mod files.`,
  );
}

let cleanedUp = false;
const maybeCleanup = () => {
  if (cleanedUp) return;
  if (!modsStoreSync.getLoadState().hasLoaded) return;
  if (!nexusmodsStoreModinfoSync.getLoadState().hasLoaded) return;
  cleanedUp = true;
  cleanupUnusedMetadata().catch(console.error);
};
modsStoreSync.onLoadResolved(maybeCleanup);
nexusmodsStoreModinfoSync.onLoadResolved(maybeCleanup);
maybeCleanup();
