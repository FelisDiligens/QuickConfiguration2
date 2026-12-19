import { AnyError, commandErrorToString } from "@/commands/errors";
import Mods from "@/commands/mods";
import AddResourceModal from "@/components/modals/mods/resourceList/AddResourceModal";
import { confirmModal, openModal } from "@/hooks/useModal";
import { addToast } from "@/hooks/useToasts";
import { useProfilesStore } from "@/stores/profiles";
import { useResourceListStore } from "@/stores/resourceList";
import _ from "lodash";
import { t } from "i18next";

export async function addArchive() {
  const name = await openModal(AddResourceModal, undefined);
  if (name) {
    console.log(`Added archive: ${name}`);
    useResourceListStore.getState().addResource(name);
  }
}

export async function removeArchive(name: string) {
  const confirmed = await confirmModal({
    title: t("mods.resourceListTab.modals.removeArchiveTitle"),
    children: t("mods.resourceListTab.modals.removeArchiveText", {
      archive: name,
    }),
  });
  if (confirmed) {
    console.log(`Removed archive: ${name}`);
    useResourceListStore.getState().removeResource(name);
  }
}

export async function addUnlistedArchives() {
  try {
    const resources = useResourceListStore.getState().resources;
    const gamePath = useProfilesStore.getState().getGamePath();
    if (!gamePath) throw new Error(t("mods.errors.unsetGamePath"));

    const newResources = await Mods.resourceList.addUnlistedArchives(
      resources,
      gamePath,
    );
    useResourceListStore.getState().setResources(newResources);

    addToast({
      title: t("mods.resourceListTab.toasts.addedUnlistedArchives"),
      text: t("mods.resourceListTab.toasts.addedUnlistedArchivesText", {
        count: _.difference(newResources, resources).length,
      }),
      variant: "success",
    });
  } catch (error) {
    addToast({
      title: t("errors.anErrorOccurred"),
      text: t("common.error") + ": " + commandErrorToString(error as AnyError),
      variant: "danger",
    });
  }
}

export async function removeNonExistantArchives() {
  try {
    const resources = useResourceListStore.getState().resources;
    const gamePath = useProfilesStore.getState().getGamePath();
    if (!gamePath) throw new Error(t("mods.errors.unsetGamePath"));

    const newResources = await Mods.resourceList.removeNonExistantArchives(
      resources,
      gamePath,
    );
    useResourceListStore.getState().setResources(newResources);

    addToast({
      title: t("mods.resourceListTab.toasts.removedNonExistantArchives"),
      text: t("mods.resourceListTab.toasts.removedNonExistantArchivesText", {
        count: _.difference(resources, newResources).length,
      }),
      variant: "success",
    });
  } catch (error) {
    addToast({
      title: t("errors.anErrorOccurred"),
      text: t("common.error") + ": " + commandErrorToString(error as AnyError),
      variant: "danger",
    });
  }
}

export async function removeGameArchives() {
  try {
    const resources = useResourceListStore.getState().resources;
    const newResources = await Mods.resourceList.removeGameArchives(resources);
    useResourceListStore.getState().setResources(newResources);

    addToast({
      title: t("mods.resourceListTab.toasts.removedGameArchives"),
      text: t("mods.resourceListTab.toasts.removedGameArchivesText", {
        count: _.difference(resources, newResources).length,
      }),
      variant: "success",
    });
  } catch (error) {
    addToast({
      title: t("errors.anErrorOccurred"),
      text: t("common.error") + ": " + commandErrorToString(error as AnyError),
      variant: "danger",
    });
  }
}
