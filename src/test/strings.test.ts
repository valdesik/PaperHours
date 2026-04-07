import { describe, it, expect } from "vitest";
import { getStrings } from "../services/strings";
import en from "../locales/en.json";
import no from "../locales/no.json";

describe("getStrings", () => {
  it("returns English strings for 'en'", () => {
    const strings = getStrings("en");
    expect(strings).toEqual(en);
  });

  it("returns Norwegian strings for 'no'", () => {
    const strings = getStrings("no");
    expect(strings).toEqual(no);
  });

  it("falls back to English for an unknown language", () => {
    // "uk" is in the AppLanguage union but has no locale file registered
    const strings = getStrings("uk");
    expect(strings).toEqual(en);
  });
});

describe("locale completeness", () => {
  const enKeys = Object.keys(en).sort();
  const noKeys = Object.keys(no).sort();

  it("both languages have the same set of keys", () => {
    expect(enKeys).toEqual(noKeys);
  });

  it("all required keys exist in English", () => {
    for (const key of noKeys) {
      expect(en).toHaveProperty(key);
    }
  });

  it("all required keys exist in Norwegian", () => {
    for (const key of enKeys) {
      expect(no).toHaveProperty(key);
    }
  });

  it("no empty string values in English", () => {
    for (const [key, value] of Object.entries(en)) {
      expect(value, `en.${key} is empty`).not.toBe("");
    }
  });

  it("no empty string values in Norwegian", () => {
    for (const [key, value] of Object.entries(no)) {
      expect(value, `no.${key} is empty`).not.toBe("");
    }
  });
});
