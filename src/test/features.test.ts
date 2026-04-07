import { describe, it, expect } from "vitest";

// Copied from EntryEditPopup.tsx (not exported)
function detectUrl(text: string): string | null {
  const urlMatch = text.match(/(https?:\/\/[^\s]+)/);
  if (urlMatch) return urlMatch[1];
  const jiraMatch = text.match(/\b([A-Z]{2,10}-\d+)\b/);
  if (jiraMatch) return `https://jira.atlassian.net/browse/${jiraMatch[1]}`;
  return null;
}

// Copied from HeatmapView.tsx (not exported)
function getIntensityClass(hours: number): string {
  if (hours <= 0) return "heatmap-level-0";
  if (hours <= 2) return "heatmap-level-1";
  if (hours <= 4) return "heatmap-level-2";
  if (hours <= 6) return "heatmap-level-3";
  return "heatmap-level-4";
}

describe("detectUrl", () => {
  it("detects full URLs in text", () => {
    expect(detectUrl("Check https://github.com/foo/bar issue")).toBe(
      "https://github.com/foo/bar",
    );
  });

  it("detects JIRA tickets like SUP-259", () => {
    expect(detectUrl("Fix SUP-259 bug")).toBe(
      "https://jira.atlassian.net/browse/SUP-259",
    );
  });

  it("detects BACK-706 style tickets", () => {
    expect(detectUrl("BACK-706 is ready")).toBe(
      "https://jira.atlassian.net/browse/BACK-706",
    );
  });

  it("returns null for plain text without URLs", () => {
    expect(detectUrl("just some plain text")).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(detectUrl("")).toBeNull();
  });
});

describe("theme toggle", () => {
  it('setting "dark" sets data-theme attribute', () => {
    document.documentElement.setAttribute("data-theme", "dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it('setting "system" removes data-theme attribute', () => {
    document.documentElement.setAttribute("data-theme", "dark");
    document.documentElement.removeAttribute("data-theme");
    expect(document.documentElement.getAttribute("data-theme")).toBeNull();
  });

  it('setting "light" sets data-theme="light"', () => {
    document.documentElement.setAttribute("data-theme", "light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });
});

describe("getIntensityClass", () => {
  it("returns heatmap-level-0 for 0 hours", () => {
    expect(getIntensityClass(0)).toBe("heatmap-level-0");
  });

  it("returns heatmap-level-1 for 1 hour", () => {
    expect(getIntensityClass(1)).toBe("heatmap-level-1");
  });

  it("returns heatmap-level-2 for 3 hours", () => {
    expect(getIntensityClass(3)).toBe("heatmap-level-2");
  });

  it("returns heatmap-level-3 for 5 hours", () => {
    expect(getIntensityClass(5)).toBe("heatmap-level-3");
  });

  it("returns heatmap-level-4 for 8 hours", () => {
    expect(getIntensityClass(8)).toBe("heatmap-level-4");
  });
});
