import { resourceListStoreSync } from "@/stores/resourceList";
import { useSyncLoadState } from "@/utils/zustand";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  PageAlert,
  PageContainer,
  PageErrorAlert,
  PageLoadingAlert,
  PageTitle,
} from "@/components/common";

interface Props {
  title: string;
  children?: React.ReactNode;
}

export function ResourceListBoundary(props: Props) {
  const { t } = useTranslation();
  const { hasLoaded, isPending, error } = useSyncLoadState(
    resourceListStoreSync,
  );
  useEffect(() => {
    // The store is invalidated when the ini key or the profile's ini paths change, so this
    // also reloads after switching profiles. Those changes must not load on their own: the
    // list is read from the ini files cached by `ini_load`, which only holds the new
    // profile's ini once `IniBoundary` (our parent) has finished loading it.
    if (!hasLoaded) resourceListStoreSync.load().catch(console.error);
  }, [hasLoaded]);
  if (error) {
    return (
      <PageContainer>
        <PageTitle>{props.title}</PageTitle>
        <PageAlert>{t("mods.resourceList.loadFailed")}</PageAlert>
        <PageErrorAlert reason={error} />
      </PageContainer>
    );
  } else if (!hasLoaded || isPending) {
    return (
      <PageContainer>
        <PageTitle>{props.title}</PageTitle>
        <PageLoadingAlert>{t("common.loading")}</PageLoadingAlert>
      </PageContainer>
    );
  } else {
    return <>{props.children}</>;
  }
}
