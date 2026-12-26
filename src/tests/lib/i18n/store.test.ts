import { commands, Translation } from "@/commands/bindings";
import en from "@/i18n/en.json";
import { useTranslationsStore } from "@/lib/i18n/store";
import { vi } from "vitest";

vi.unmock("@/commands/bindings");
vi.mock("@/commands/bindings", () => ({
  commands: {
    loadTranslation: vi.fn(),
    saveTranslation: vi.fn(() => Promise.resolve(null)),
    loadAllTranslationMetadata: vi.fn(() => Promise.resolve([])),
  },
}));

const mockedLoadTranslation = vi.mocked(commands.loadTranslation);
const mockedSaveTranslation = vi.mocked(commands.saveTranslation);
const mockedLoadAllMetadata = vi.mocked(commands.loadAllTranslationMetadata);

/** A partial translation as it could exist on disk: only a few strings translated. */
const partialTranslation: Translation = {
  key: "fr",
  name: "Français",
  author: "John Doe",
  translation: {
    common: { yes: "Oui" },
    settings: { title: "Paramètres" },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  useTranslationsStore.setState({
    translations: [],
    fileTranslationKeys: [],
    parseErrors: [],
    isPending: false,
    isI18nextInitialized: false,
    error: null,
  });
  mockedLoadAllMetadata.mockResolvedValue([]);
  mockedSaveTranslation.mockResolvedValue(null);
});

describe("createTranslation", () => {
  it("bases the new translation on a built-in translation", async () => {
    const fileName = await useTranslationsStore
      .getState()
      .createTranslation("fr", "Français", "John Doe", "de");

    expect(fileName).toBe("fr.json");
    expect(mockedLoadTranslation).not.toHaveBeenCalled();
    expect(mockedSaveTranslation).toHaveBeenCalledWith("fr.json", {
      name: "Français",
      author: "John Doe",
      translation: expect.objectContaining({
        // The base translation (de) wins where it has a string:
        settings: expect.objectContaining({
          localization: expect.objectContaining({ title: "Lokalisation" }),
        }),
      }),
    });
  });

  it("fills strings missing in the base translation with English", async () => {
    mockedLoadTranslation.mockResolvedValue(partialTranslation);

    await useTranslationsStore
      .getState()
      .createTranslation("it", "Italiano", "John Doe", "fr");

    expect(mockedLoadTranslation).toHaveBeenCalledWith("fr");
    const saved = mockedSaveTranslation.mock.calls[0][1];
    // Strings from the base translation are kept:
    expect(saved.translation.common).toMatchObject({ yes: "Oui" });
    expect(saved.translation.settings).toMatchObject({ title: "Paramètres" });
    // Missing strings are filled in from English:
    expect(saved.translation.common).toMatchObject({ no: en.common.no });
    expect(saved.translation.settings).toMatchObject({
      localization: en.settings.localization,
    });
  });
});

describe("fillTranslation", () => {
  it("adds missing English texts but keeps existing texts and metadata", async () => {
    mockedLoadTranslation.mockResolvedValue(partialTranslation);

    const fileName = await useTranslationsStore
      .getState()
      .fillTranslation("fr");

    expect(fileName).toBe("fr.json");
    expect(mockedSaveTranslation).toHaveBeenCalledWith("fr.json", {
      name: "Français",
      author: "John Doe",
      translation: expect.objectContaining({
        common: expect.objectContaining({
          yes: "Oui",
          no: en.common.no,
        }),
        settings: expect.objectContaining({
          title: "Paramètres",
          localization: en.settings.localization,
        }),
      }),
    });
  });
});

describe("loadTranslations", () => {
  it("tracks which translations exist as files on disk", async () => {
    mockedLoadAllMetadata.mockResolvedValue([
      {
        status: "ok",
        value: { key: "fr", name: "Français", author: "John Doe" },
      },
      {
        status: "ok",
        value: { key: "es", name: "Español", author: "Jane Doe" },
      },
    ]);

    await useTranslationsStore.getState().loadTranslations();

    const state = useTranslationsStore.getState();
    expect(state.fileTranslationKeys).toEqual(["fr", "es"]);
    // Built-in translations are included in the overall list:
    expect(state.translations.map((t) => t.key)).toEqual(
      expect.arrayContaining(["en", "de", "fr", "es"]),
    );
  });
});
