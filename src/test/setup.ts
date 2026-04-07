import { vi } from "vitest";
import "@testing-library/jest-dom";

// Mock DOM APIs missing in jsdom
Element.prototype.scrollIntoView = vi.fn();

// Mock Tauri APIs
const mockTauriDialog = {
  save: vi.fn().mockResolvedValue(null),
  open: vi.fn().mockResolvedValue(null),
  message: vi.fn().mockResolvedValue(undefined),
  ask: vi.fn().mockResolvedValue(true),
};

const mockTauriFs = {
  writeTextFile: vi.fn().mockResolvedValue(undefined),
  readTextFile: vi.fn().mockResolvedValue(""),
  writeFile: vi.fn().mockResolvedValue(undefined),
};

const mockTauriEvent = {
  listen: vi.fn().mockResolvedValue(() => {}),
};

const mockTauriOpener = {
  openUrl: vi.fn().mockResolvedValue(undefined),
};

vi.mock("@tauri-apps/plugin-dialog", () => mockTauriDialog);
vi.mock("@tauri-apps/plugin-fs", () => mockTauriFs);
vi.mock("@tauri-apps/api/event", () => mockTauriEvent);
vi.mock("@tauri-apps/plugin-opener", () => mockTauriOpener);
vi.mock("@tauri-apps/plugin-sql", () => ({
  default: {
    load: vi.fn().mockResolvedValue({
      execute: vi.fn().mockResolvedValue(undefined),
      select: vi.fn().mockResolvedValue([]),
    }),
  },
}));
