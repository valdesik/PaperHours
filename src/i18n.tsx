import { createContext, useContext } from "react";
import type { AppLanguage } from "./types/models";
import { getStrings, type LocalizedStrings } from "./services/strings";

const I18nContext = createContext<LocalizedStrings>(getStrings("en"));

export function I18nProvider({ lang, children }: { lang: AppLanguage; children: React.ReactNode }) {
  const strings = getStrings(lang);
  return <I18nContext.Provider value={strings}>{children}</I18nContext.Provider>;
}

export function useI18n(): LocalizedStrings {
  return useContext(I18nContext);
}
