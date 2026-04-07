import type { AppLanguage } from "../types/models";
import en from "../locales/en.json";
import no from "../locales/no.json";

export type LocalizedStrings = typeof en;

const locales: Record<string, LocalizedStrings> = { en, no };

export function getStrings(lang: AppLanguage): LocalizedStrings {
  return locales[lang] ?? en;
}
