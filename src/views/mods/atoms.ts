import { atom } from "jotai";

export type ModPageTabs =
  "modorder" | "resourcelist" | "downloads" | "settings";
export const activeTabAtom = atom<ModPageTabs>("modorder");
