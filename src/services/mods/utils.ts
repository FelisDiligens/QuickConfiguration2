import { ManagedMod } from "@/commands/bindings";

export function createBaseManagedMod(basename?: string): ManagedMod {
  return {
    key: crypto.randomUUID(),
    title: basename || "",
    folderName: (basename || "").replace(/[^a-zA-Z0-9\-._ ]/g, "-").trim(),
    version: "",
    url: "",
    notes: "",
    enabled: true,
    options: {
      rootFolder: ".",
    },
  };
}
