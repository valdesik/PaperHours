import { describe, it, expect } from "vitest";
import { getCurrencySymbol, CURRENCIES } from "../types/models";
import { formatHours } from "../services/formatHours";
import { autoParse } from "../services/clipboardParser";

// ---------------------------------------------------------------------------
// models.ts
// ---------------------------------------------------------------------------
describe("getCurrencySymbol", () => {
  it("returns $ for USD", () => {
    expect(getCurrencySymbol("USD")).toBe("$");
  });

  it("returns \u20AC for EUR", () => {
    expect(getCurrencySymbol("EUR")).toBe("\u20AC");
  });

  it("returns kr for NOK", () => {
    expect(getCurrencySymbol("NOK")).toBe("kr");
  });

  it("returns \u20B4 for UAH", () => {
    expect(getCurrencySymbol("UAH")).toBe("\u20B4");
  });

  it("falls back to the code string for an unknown currency", () => {
    expect(getCurrencySymbol("XYZ")).toBe("XYZ");
  });
});

describe("CURRENCIES", () => {
  it("contains all expected currency codes", () => {
    const codes = CURRENCIES.map((c) => c.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        "USD",
        "EUR",
        "GBP",
        "NOK",
        "UAH",
        "PLN",
        "SEK",
        "CHF",
        "JPY",
        "CAD",
      ])
    );
  });

  it("has exactly 10 entries", () => {
    expect(CURRENCIES).toHaveLength(10);
  });
});

// ---------------------------------------------------------------------------
// formatHours.ts
// ---------------------------------------------------------------------------
describe("formatHours", () => {
  it('formats whole number 8 as "8"', () => {
    expect(formatHours(8)).toBe("8");
  });

  it('formats 7.5 as "7.5"', () => {
    expect(formatHours(7.5)).toBe("7.5");
  });

  it('formats 0 as "0"', () => {
    expect(formatHours(0)).toBe("0");
  });

  it('formats 1.25 as "1.25"', () => {
    expect(formatHours(1.25)).toBe("1.25");
  });

  it("does not produce trailing zeros", () => {
    expect(formatHours(3.0)).toBe("3");
    expect(formatHours(2.1)).toBe("2.1");
    expect(formatHours(4.5)).toBe("4.5");
  });
});

// ---------------------------------------------------------------------------
// clipboardParser.ts – autoParse
// ---------------------------------------------------------------------------
describe("autoParse", () => {
  it("parses tab-separated data with date, description, and hours", () => {
    const text = [
      "Date\tDescription\tHours",
      "01.03.2026\tDesign review\t4",
      "02.03.2026\tImplementation\t7.5",
    ].join("\n");

    const result = autoParse(text);
    expect(result).not.toBeNull();
    expect(result).toHaveLength(2);
    expect(result![0].description).toBe("Design review");
    expect(result![0].hours).toBe(4);
    expect(result![1].description).toBe("Implementation");
    expect(result![1].hours).toBe(7.5);
  });

  it("returns null for invalid / insufficient data", () => {
    expect(autoParse("just a single line")).toBeNull();
    expect(autoParse("")).toBeNull();
  });

  it("detects semicolon delimiter", () => {
    const text = [
      "Date;Description;Hours",
      "2026-03-01;Backend work;6",
      "2026-03-02;Frontend work;8",
    ].join("\n");

    const result = autoParse(text);
    expect(result).not.toBeNull();
    expect(result).toHaveLength(2);
    expect(result![0].description).toBe("Backend work");
    expect(result![0].hours).toBe(6);
    expect(result![1].description).toBe("Frontend work");
    expect(result![1].hours).toBe(8);
  });
});
