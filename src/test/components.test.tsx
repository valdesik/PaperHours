import { describe, it, expect, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "@testing-library/react";
import { I18nProvider } from "../i18n";
import type { AppLanguage } from "../types/models";

// ── Mocks ───────────────────────────────────────────────────────────────────

vi.mock("../services/database", () => ({
  getAllTimesheets: vi.fn().mockResolvedValue([]),
  getTimesheetEntries: vi.fn().mockResolvedValue([]),
  getActivityLog: vi.fn().mockResolvedValue([]),
  clearActivityLog: vi.fn().mockResolvedValue(undefined),
  getAllProjects: vi.fn().mockResolvedValue([]),
}));

// ── Helper ──────────────────────────────────────────────────────────────────

function renderWithI18n(ui: React.ReactElement, lang: AppLanguage = "en") {
  return render(<I18nProvider lang={lang}>{ui}</I18nProvider>);
}

// ── Imports (after mocks) ───────────────────────────────────────────────────

import CommandPalette from "../components/CommandPalette";
import GlobalSearch from "../components/GlobalSearch";
import ActivityLogView from "../components/ActivityLogView";

// ── CommandPalette ──────────────────────────────────────────────────────────

describe("CommandPalette", () => {
  const sampleCommands = [
    { id: "dashboard", label: "Go to Dashboard", shortcut: "G D", section: "Navigation", icon: "🏠", action: vi.fn() },
    { id: "timesheets", label: "Go to Timesheets", shortcut: "G T", section: "Navigation", icon: "📋", action: vi.fn() },
    { id: "new-ts", label: "New Timesheet", shortcut: "N", section: "Create", icon: "➕", action: vi.fn() },
  ];

  it("renders with placeholder text", () => {
    renderWithI18n(<CommandPalette onClose={vi.fn()} commands={sampleCommands} />);
    expect(screen.getByPlaceholderText("Type a command...")).toBeInTheDocument();
  });

  it("shows all commands passed as props", () => {
    renderWithI18n(<CommandPalette onClose={vi.fn()} commands={sampleCommands} />);
    expect(screen.getByText("Go to Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Go to Timesheets")).toBeInTheDocument();
    expect(screen.getByText("New Timesheet")).toBeInTheDocument();
  });

  it("shows section headings", () => {
    renderWithI18n(<CommandPalette onClose={vi.fn()} commands={sampleCommands} />);
    expect(screen.getByText("Navigation")).toBeInTheDocument();
    expect(screen.getByText("Create")).toBeInTheDocument();
  });

  it("filters commands when typing", async () => {
    const user = userEvent.setup();
    renderWithI18n(<CommandPalette onClose={vi.fn()} commands={sampleCommands} />);

    const input = screen.getByPlaceholderText("Type a command...");
    await user.type(input, "Dashboard");

    expect(screen.getByText("Go to Dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Go to Timesheets")).not.toBeInTheDocument();
    expect(screen.queryByText("New Timesheet")).not.toBeInTheDocument();
  });

  it("shows empty state when no commands match", async () => {
    const user = userEvent.setup();
    renderWithI18n(<CommandPalette onClose={vi.fn()} commands={sampleCommands} />);

    const input = screen.getByPlaceholderText("Type a command...");
    await user.type(input, "zzzzzzz");

    expect(screen.getByText("No matching commands")).toBeInTheDocument();
  });

  it("filters by section name", async () => {
    const user = userEvent.setup();
    renderWithI18n(<CommandPalette onClose={vi.fn()} commands={sampleCommands} />);

    const input = screen.getByPlaceholderText("Type a command...");
    await user.type(input, "Create");

    expect(screen.getByText("New Timesheet")).toBeInTheDocument();
    expect(screen.queryByText("Go to Dashboard")).not.toBeInTheDocument();
  });
});

// ── GlobalSearch ────────────────────────────────────────────────────────────

describe("GlobalSearch", () => {
  it("renders the search input with placeholder", () => {
    renderWithI18n(
      <GlobalSearch onClose={vi.fn()} onSelectTimesheet={vi.fn()} />
    );
    expect(screen.getByPlaceholderText("Search all entries...")).toBeInTheDocument();
  });

  it("shows no-results message after typing with no matches", async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <GlobalSearch onClose={vi.fn()} onSelectTimesheet={vi.fn()} />
    );

    const input = screen.getByPlaceholderText("Search all entries...");
    await user.type(input, "nonexistent");

    await waitFor(() => {
      expect(screen.getByText("No results found")).toBeInTheDocument();
    });
  });
});

// ── ActivityLogView ─────────────────────────────────────────────────────────

describe("ActivityLogView", () => {
  it("renders the title", async () => {
    renderWithI18n(<ActivityLogView onClose={vi.fn()} />);
    expect(screen.getByText("Activity Log")).toBeInTheDocument();
  });

  it("shows empty state when there are no entries", async () => {
    renderWithI18n(<ActivityLogView onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("No activity recorded yet.")).toBeInTheDocument();
    });
  });

  it("does not show clear button when empty", async () => {
    renderWithI18n(<ActivityLogView onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText("No activity recorded yet.")).toBeInTheDocument();
    });

    expect(screen.queryByText("Clear")).not.toBeInTheDocument();
  });
});

// ── i18n switching ──────────────────────────────────────────────────────────

describe("i18n switching", () => {
  const commands = [
    { id: "test", label: "Test", section: "General", icon: "T", action: vi.fn() },
  ];

  it("CommandPalette shows English placeholder when lang is 'en'", () => {
    renderWithI18n(<CommandPalette onClose={vi.fn()} commands={commands} />, "en");
    expect(screen.getByPlaceholderText("Type a command...")).toBeInTheDocument();
  });

  it("CommandPalette shows Norwegian placeholder when lang is 'no'", () => {
    renderWithI18n(<CommandPalette onClose={vi.fn()} commands={commands} />, "no");
    expect(screen.getByPlaceholderText("Skriv en kommando...")).toBeInTheDocument();
  });

  it("ActivityLogView shows Norwegian title when lang is 'no'", async () => {
    renderWithI18n(<ActivityLogView onClose={vi.fn()} />, "no");
    expect(screen.getByText("Aktivitetslogg")).toBeInTheDocument();
  });

  it("ActivityLogView shows Norwegian empty state when lang is 'no'", async () => {
    renderWithI18n(<ActivityLogView onClose={vi.fn()} />, "no");

    await waitFor(() => {
      expect(screen.getByText("Ingen aktivitet registrert ennå.")).toBeInTheDocument();
    });
  });
});
