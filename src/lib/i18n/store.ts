import {
  commands,
  Translation,
  TranslationJson,
  TranslationMeta,
} from "@/commands/bindings";
import {
  AnyError,
  commandErrorIsTranslationParseError,
  TranslationParseError,
} from "@/commands/errors";
import { default as i18next } from "i18next";
import _ from "lodash";
import { create } from "zustand";
import { builtinTranslations } from "./translations";

export function deepmerge<T>(a: T, b: T | undefined): T {
  if (b === undefined) return _.cloneDeep(a);
  return _.mergeWith(_.cloneDeep(a), b, (_objValue, srcValue) =>
    Array.isArray(srcValue) ? _.cloneDeep(srcValue) : undefined,
  );
}

/** Load a full translation by key: built-in translations first, then from disk. */
async function loadFullTranslation(key: string): Promise<Translation> {
  const builtin = builtinTranslations.find((t) => t.key === key);
  if (builtin) return builtin;
  return commands.loadTranslation(key);
}

/** The built-in English translation that fills in missing strings. */
function getEnglishTranslation(): Translation {
  const english = builtinTranslations.find((t) => t.key === "en");
  if (!english) throw new Error("Couldn't get English translation");
  return english;
}

export interface TranslationsStore {
  translations: TranslationMeta[];
  /** Keys of translations that exist as json files in the translations folder (no built-ins, no templates). */
  fileTranslationKeys: string[];
  parseErrors: TranslationParseError[];
  isPending: boolean;
  isI18nextInitialized: boolean;
  error: AnyError;
  /** Get metadata about a translation by key. */
  getTranslation: (key: string) => TranslationMeta | undefined;
  /** Load translations from disk and reload i18next. */
  loadTranslations: () => Promise<TranslationMeta[]>;
  /**
   * Create a new translation file `{key}.json` based on an existing translation.
   * Strings that the base translation is missing are filled in from the
   * built-in English translation.
   * @returns the created file name
   */
  createTranslation: (
    key: string,
    name: string,
    author: string,
    baseKey: string,
  ) => Promise<string>;
  /**
   * Fill an existing translation file on disk with strings that are missing
   * compared to the built-in English translation.
   * @returns the updated file name
   */
  fillTranslation: (key: string) => Promise<string>;
}

/** The translations store keeps metadata about built-in and dynamically loaded translations. */
export const useTranslationsStore = create<TranslationsStore>()((set, get) => ({
  translations: [],
  fileTranslationKeys: [],
  parseErrors: [],
  isPending: false,
  isI18nextInitialized: false,
  error: null,
  getTranslation: (key) => get().translations.find((lng) => lng.key === key),
  loadTranslations: async () => {
    if (get().isPending) return get().translations;
    set({
      isPending: true,
      error: null,
      parseErrors: [],
    });
    try {
      const results = await commands.loadAllTranslationMetadata();
      const translations = [];
      const fileKeys: string[] = [];
      for (const result of results) {
        if (result.status === "ok") {
          translations.push(result.value);
          fileKeys.push(result.value.key);
        } else if (commandErrorIsTranslationParseError(result.value)) {
          set({ parseErrors: [...get().parseErrors, result.value] });
        } else {
          throw result.value;
        }
      }
      useTranslationsStore.setState({
        translations: _(translations)
          .concat(
            builtinTranslations.map(({ translation: _, ...metadata }) => ({
              ...metadata,
            })),
          )
          .concat(get().translations)
          .uniqBy("key")
          .value(),
        fileTranslationKeys: fileKeys,
      });
      if (get().isI18nextInitialized) {
        await i18next.reloadResources();
      }
    } catch (error) {
      set({ error: error as AnyError });
      throw error;
    } finally {
      set({ isPending: false });
    }
    return get().translations;
  },
  createTranslation: async (key, name, author, baseKey) => {
    const english = getEnglishTranslation();
    const base = await loadFullTranslation(baseKey);
    const translation: TranslationJson = {
      name,
      author,
      translation: deepmerge(english.translation, base.translation),
    };
    const fileName = `${key}.json`;
    await commands.saveTranslation(fileName, translation);
    await get().loadTranslations();
    return fileName;
  },
  fillTranslation: async (key) => {
    const english = getEnglishTranslation();
    const current = await commands.loadTranslation(key);
    const translation: TranslationJson = {
      name: current.name,
      author: current.author,
      translation: deepmerge(english.translation, current.translation),
    };
    const fileName = `${key}.json`;
    await commands.saveTranslation(fileName, translation);
    await get().loadTranslations();
    return fileName;
  },
}));

/**
 * Metadata of the translations that exist as json files in the translations
 * folder, excluding built-in translations and template files.
 */
export function useFileTranslations(): TranslationMeta[] {
  const translations = useTranslationsStore((s) => s.translations);
  const fileKeys = useTranslationsStore((s) => s.fileTranslationKeys);
  return translations.filter((t) => fileKeys.includes(t.key));
}
