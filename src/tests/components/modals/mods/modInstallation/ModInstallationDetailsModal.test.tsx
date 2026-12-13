import type { DirEntry, ManagedMod } from "@/commands/bindings";
import { commands } from "@/commands/bindings";
import Mods from "@/commands/mods";
import MyThemeProvider from "@/components/MyThemeProvider";
import ModInstallationDetailsModal, {
  ModInstallationDetailsModalData,
} from "@/components/modals/mods/modInstallation/ModInstallationDetailsModal";
import { useModsStore } from "@/stores/mods";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

// Used by `pathJoinSync`, which resolves the temp path and the readme paths:
vi.mock("@tauri-apps/plugin-os", () => ({ family: () => "linux" }));

vi.mock(import("@/commands/bindings"), async (importOriginal) => {
  const originalModule = await importOriginal();
  return {
    ...originalModule,
    commands: {
      ...originalModule.commands,
      isFilenameValid: vi.fn(),
      sanitizeFilename: vi.fn(),
      openPathInFileExplorer: vi.fn(),
      pathStripPrefix: vi.fn(),
    },
  };
});

vi.mock("@/commands/mods", () => ({
  default: {
    actions: {
      tempFolder: {
        uncheckUnneededEntries: vi.fn(),
        diagnoseIssues: vi.fn(),
        listContent: vi.fn(),
      },
    },
  },
}));

vi.mock("@/stores/mods", async () => {
  const { create } = await import("zustand");
  return {
    useModsStore: create<{
      mods: ManagedMod[];
      getMod: (key: string) => ManagedMod | undefined;
    }>()((_set, get) => ({
      mods: [],
      getMod: (key) => get().mods.find((mod) => mod.key === key),
    })),
  };
});

vi.mock("@/stores/profiles", async () => {
  const { create } = await import("zustand");
  return {
    useProfilesStore: create<{
      getModsPath: () => string | undefined;
      getModsTmpPath: () => string | undefined;
      getGamePath: () => string | undefined;
    }>()(() => ({
      getModsPath: () => "/game/Mods",
      getModsTmpPath: () => "/game/Mods/_tmp",
      getGamePath: () => "/game",
    })),
  };
});

// Supplies the emotion theme that the modal reads (`theme.card.maxWidth`):
vi.mock("@/hooks/useTheme", () => ({ default: () => "dark" }));

vi.mock("@/stores/settings", async () => {
  const { create } = await import("zustand");
  return {
    useSettingsStore: create<{ useGameCursor: boolean }>()(() => ({
      useGameCursor: false,
    })),
  };
});

const I18N_PREFIX = "mods.modOrderTab.modals.installationModal";
const FOLDER_NAME_LABEL = `${I18N_PREFIX}.modFolderName`;
const INSTALL_BUTTON = `${I18N_PREFIX}.installButton`;
const UPDATE_TAB = `${I18N_PREFIX}.updateMod`;

/** A mod that is already installed, i.e. a possible update target. */
const installedMod: ManagedMod = {
  key: "installed-mod-key",
  title: "Installed Mod",
  folderName: "InstalledMod",
  version: "1.2.3",
  url: "https://www.nexusmods.com/fallout76/mods/42",
  notes: "",
  enabled: true,
  options: { rootFolder: "Data" },
};

/** The mod built from the downloaded archive, the way `openInstallModal` builds it. */
function createDownloadedMod(): ManagedMod {
  return {
    key: "downloaded-mod-key",
    title: "Downloaded Mod",
    folderName: "DownloadedMod-1-2-4-0",
    version: "",
    url: "https://www.nexusmods.com/fallout76/mods/42",
    notes: "",
    enabled: true,
    options: { rootFolder: "." },
  };
}

const fileContents: DirEntry[] = [
  { type: "file", path: "readme.txt", name: "readme.txt" },
  { type: "file", path: "mod.ba2", name: "mod.ba2" },
];

/**
 * Renders the modal and returns the mock of its `close` prop, which receives the
 * result that `installFromFileWithPath` hands to `installMod`.
 */
async function renderModal(data: ModInstallationDetailsModalData) {
  const close = vi.fn();
  render(
    <MyThemeProvider>
      <ModInstallationDetailsModal
        data={data}
        isOpen={true}
        close={close}
        cancel={vi.fn()}
      />
    </MyThemeProvider>,
  );
  // Flushes the promises of the modal's `useAsync` calls (folder name validation):
  await act(async () => {
    await Promise.resolve();
  });
  return close;
}

/** Clicks the install button, which must be enabled by then. */
function clickInstall() {
  const installButton = screen.getByRole("button", { name: INSTALL_BUTTON });
  expect(installButton).toBeEnabled();
  fireEvent.click(installButton);
}

beforeEach(() => {
  useModsStore.setState({ mods: [installedMod] });
  vi.mocked(commands.isFilenameValid).mockResolvedValue(true);
  vi.mocked(commands.sanitizeFilename).mockResolvedValue("sanitized");
  vi.mocked(Mods.actions.tempFolder.uncheckUnneededEntries).mockResolvedValue([
    "readme.txt",
  ]);
  vi.mocked(Mods.actions.tempFolder.diagnoseIssues).mockResolvedValue([]);
});

describe("ModInstallationDetailsModal", () => {
  it("takes the details of the mod that is being updated", async () => {
    const close = await renderModal({
      mod: createDownloadedMod(),
      updateModKey: installedMod.key,
      fileContents,
    });

    const folderNameInput = screen.getByLabelText(FOLDER_NAME_LABEL);
    expect(folderNameInput).toHaveValue(installedMod.folderName);
    expect(folderNameInput).toBeDisabled();

    clickInstall();

    expect(close).toHaveBeenCalledWith({
      mod: expect.objectContaining({
        key: installedMod.key,
        title: installedMod.title,
        folderName: installedMod.folderName,
        version: installedMod.version,
        options: expect.objectContaining({
          rootFolder: installedMod.options.rootFolder,
        }),
      }),
      paths: ["readme.txt"],
    });
  });

  it("takes the details of the downloaded mod when it is not an update", async () => {
    const downloadedMod = createDownloadedMod();
    const close = await renderModal({ mod: downloadedMod, fileContents });

    const folderNameInput = screen.getByLabelText(FOLDER_NAME_LABEL);
    expect(folderNameInput).toHaveValue(downloadedMod.folderName);
    expect(folderNameInput).toBeEnabled();

    clickInstall();

    expect(close).toHaveBeenCalledWith(
      expect.objectContaining({
        mod: expect.objectContaining({
          key: downloadedMod.key,
          folderName: downloadedMod.folderName,
        }),
      }),
    );
  });

  it("takes the details of the mod picked in the update tab", async () => {
    const close = await renderModal({
      mod: createDownloadedMod(),
      fileContents,
    });

    fireEvent.click(screen.getByText(UPDATE_TAB));
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: installedMod.key },
    });

    expect(screen.getByLabelText(FOLDER_NAME_LABEL)).toHaveValue(
      installedMod.folderName,
    );

    clickInstall();

    expect(close).toHaveBeenCalledWith(
      expect.objectContaining({
        mod: expect.objectContaining({
          key: installedMod.key,
          folderName: installedMod.folderName,
        }),
      }),
    );
  });

  it("installs the files that the auto-fix leaves enabled", async () => {
    const close = await renderModal({
      mod: createDownloadedMod(),
      fileContents,
    });

    expect(Mods.actions.tempFolder.uncheckUnneededEntries).toHaveBeenCalledWith(
      fileContents,
    );

    clickInstall();

    expect(close).toHaveBeenCalledWith(
      expect.objectContaining({ paths: ["readme.txt"] }),
    );
  });
});
