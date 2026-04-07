<p align="center">
  <img src="src-tauri/icons/icon.svg" width="128" height="128" alt="PaperHours icon">
</p>

<h1 align="center">PaperHours</h1>

<p align="center">
  <strong>Professional timesheet manager with PDF export and auto-tracking</strong><br>
  Built with Tauri + React + TypeScript
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="Platform">
  <img src="https://img.shields.io/badge/license-AGPL--3.0-green" alt="License">
  <img src="https://img.shields.io/badge/tauri-v2-orange" alt="Tauri v2">
</p>

---

## Screenshots

<p align="center">
  <img src="screenshots/dashboard.png" width="700" alt="Dashboard">
</p>

<p align="center">
  <img src="screenshots/statistics.png" width="700" alt="Statistics">
</p>

<p align="center">
  <img src="screenshots/calendar.png" width="700" alt="Calendar">
</p>

<p align="center">
  <img src="screenshots/tasks.png" width="700" alt="Tasks">
</p>

<p align="center">
  <img src="screenshots/reports.png" width="700" alt="Reports">
</p>

---

## Features

### Auto-Track
- **Automatic IDE detection** -- detects which project you're working on by reading the active window title from PhpStorm, VS Code, WebStorm, Xcode, and other IDEs
- **Native window detection** -- uses Core Graphics API (macOS), Win32 API (Windows), xdotool (Linux) for lightweight, sub-millisecond polling with zero process spawning on macOS/Windows
- **Project matching** -- automatically matches IDE folder names to PaperHours projects by name, with manual mapping overrides for mismatched names
- **Daily time accumulation** -- silently tracks time per project throughout the day, persisted in localStorage
- **One-click entry creation** -- convert auto-tracked time into timesheet entries; automatically finds a draft timesheet for the project or creates one
- **Live preview** -- real-time display in Settings showing current app, window title, detected folder, and matched project
- **Toolbar indicator** -- green pulsing dot with project name and accumulated time when tracking; grey "Idle" indicator when not in a tracked IDE
- **Dashboard panel** -- "Auto-tracked today" panel on the home screen with per-project breakdown and "Add entry" buttons
- **Configurable** -- tracked apps list, polling interval (10s--1min), project mappings, all in Settings > IDE Integration
- **macOS permission helper** -- prompts to grant Screen Recording permission with one-click "Grant access" button that opens System Settings

### Core Timesheet Management
- **Create & manage timesheets** with project organization, color-coded categories, and multi-currency hourly rates (USD, EUR, GBP, NOK, UAH, PLN, SEK, CHF, JPY, CAD)
- **Multiple input methods** -- manual entry, clipboard paste with auto-detection, CSV/Excel import (SheetJS), drag & drop
- **Smart column mapping** -- auto-detects date, description, and hours columns from pasted/imported data with manual override
- **Built-in timer** with start/pause/resume, 15-minute rounding, and one-click entry creation
- **Task linking** -- attach Jira, Linear, or GitHub URLs to individual time entries
- **URL auto-detect** -- automatically detects URLs and JIRA ticket IDs (e.g. SUP-259, BACK-706) in descriptions and fills task links
- **Smart suggestions** -- autocomplete entry descriptions from previous entries
- **Favorites** -- save frequently used entry descriptions with preset hours for one-click entry creation
- **Drag & drop reorder** -- reorder entries in the table with grip handles
- **Undo/Redo** -- `Cmd+Z` / `Cmd+Shift+Z` for entry add, edit, delete operations
- **Timesheet status workflow** -- Draft / Submitted / Approved with visual indicators and status transitions
- **Labels/Tags** -- create color-coded labels and assign them to time entries for categorization
- **Entry comments** -- add threaded comments to individual time entries with author attribution
- **Templates** -- save entry description patterns as reusable templates and apply to new timesheets
- **Recurring entries** -- auto-create entries on a weekly schedule (e.g. "Stand-up" every Monday)
- **Focus Mode** -- distraction-free timer mode with minimal UI
- **Idle detection** -- prompts when idle during active timer with option to keep or discard time
- **Overtime alerts** -- notifications when daily (8h) or weekly (40h) limits are exceeded
- **Hour rounding** -- configurable rounding rules (5min, 15min, 30min, 1h) applied to PDF/export output
- **Onboarding wizard** -- guided setup for first-time users

### Task Management (Kanban)
- **Kanban board** -- drag-and-drop task board with To Do, In Progress, Done, and Archived columns
- **Task prioritization** -- Low, Medium, High, Urgent with visual indicators
- **Due dates** -- track deadlines with overdue highlighting
- **Project association** -- link tasks to projects with quick filtering
- **URL auto-resolution** -- paste Linear, GitHub, Jira, or Notion URLs to auto-fetch task titles

### Bug Tracker
- **Bug reporting** -- dedicated interface with severity levels (Low, Medium, High, Critical)
- **Status workflow** -- Open, In Progress, Resolved, Closed
- **Steps to reproduce** -- structured bug descriptions
- **Open/closed counts** -- at-a-glance bug status in header

### Client Management
- **Create & manage clients** -- name, email, phone, address
- **Client-to-project association** -- link clients to projects for invoicing context

### Leave Tracking
- **Time off management** -- track vacation, sick leave, holidays, personal days
- **Date range entries** -- with optional notes and leave type selection

### PDF & Export
- **Professional A4 PDF output** with customizable logo, dark/light mode, and multi-language support
- **Multi-page support** with automatic pagination and page numbers
- **Signature & date fields** at the bottom of each document
- **Batch export** -- generate PDFs for all timesheets at once
- **Invoice generation** -- auto-generate invoices from projects with hourly rates
- **CSV export** -- export individual timesheet entries
- **Excel export** -- export with formatting
- **Print view** -- print directly from the app with clean print-optimized layout

### Dashboard (Home)
- **Auto-tracked today** -- per-project time breakdown with one-click "Add entry" buttons
- **Greeting with date** and consecutive day streak counter
- **Summary cards** -- Today, This Week, This Month, Projects with goal progress bars
- **Weekly chart** -- daily breakdown with accent color for today
- **Weekly comparison** -- this week vs last week side-by-side with percentage change
- **Project breakdown** -- hours per project with color bars and earnings display
- **Today's activity** -- clickable entry list with project colors
- **Recent timesheets** -- last 5 updated with quick navigation
- **Burndown charts** -- weekly/monthly goal progress visualization
- **Agenda** -- weekly task checklist grouped by project with progress bar and project filter
- **Daily Notes** -- rich text notepad per day with @mention highlighting, ticket ID detection, auto-save, and recent notes navigation
- **GitHub-style heatmap** -- year overview with color intensity by hours per day (5 levels)

### Statistics & Analytics
- **View modes** -- Monthly, Weekly, Daily, and Compare
- **Summary cards** -- total hours, entries, work days, average hours/day
- **Stacked bar chart** -- monthly breakdown with project-colored segments per bar
- **Donut chart** -- SVG pie chart alongside project breakdown bars
- **Project breakdown** -- color-coded progress bars with click-to-filter
- **Period comparison** -- select two months and compare side-by-side (hours, entries, days, avg/day, % change)
- **Weekly breakdown** -- bar chart by week number
- **Daily activity table** -- expandable rows with individual entries, sortable by date or hours
- **Filterable** -- by year, month, and project (sidebar and main view in sync)

### Calendar
- **Monthly calendar grid** -- with entries, project colors, and click-to-navigate
- **Calendar sidebar** -- mini month navigator, summary stats, project filter, busiest days
- **Responsive** -- full-width grid with overflow handling

### Reports
- **Custom report builder** -- select date range, group by project/timesheet/date/week/month, sort, toggle columns
- **Saved report templates** -- save and load report configurations
- **CSV export** from report view with selected columns only

### Integrations
- **Notion** -- fetch tasks from Notion databases
- **Slack** -- set status when timer runs, post daily summaries to channels
- **Telegram** -- send daily summaries via Telegram bot
- **IDE plugins** -- file-based state sharing for JetBrains and VS Code extensions (`~/.paperhours/ide-state.json`)

### Settings
- **Language** -- App language (English / Norwegian) and default PDF language
- **Theme** -- System / Light / Dark with manual override
- **PDF options** -- dark mode, signature field toggle
- **Goals** -- weekly and monthly hour targets
- **Default values** -- pre-filled author name and position for new timesheets
- **Labels management** -- create, edit, delete color-coded labels
- **Clients management** -- create and manage clients with contact info
- **Reminders** -- daily notifications with configurable time, timezone (Europe/Oslo default), and work days (Mon-Fri)
- **Webhooks** -- HTTP POST on entry/timesheet events with HMAC-SHA256 signing (Zapier, Make compatible)
- **Cloud Sync** -- sync to remote REST API (Neon, Supabase, or custom backend)
- **Database backend** -- SQLite (default), MySQL, or PostgreSQL with automatic fallback to SQLite on connection failure and rollback on failed backend switch
- **Auto-update** -- check for updates on startup, download and install automatically

### Data Management
- **SQLite database** with full CRUD, cascade deletes, and foreign key constraints
- **JSON backup/restore** -- export and import entire database with duplicate detection
- **Activity log** -- tracks status changes and key actions with timestamps
- **Templates** -- save entry patterns as reusable templates
- **Recurring entries** -- auto-create entries on daily/weekly schedule
- **Toggl/Clockify import** -- parse CSV exports from popular time trackers
- **Pomodoro timer** -- 25/5 min work/break cycles alongside normal timer

### UX & Navigation
- **Command Palette** (`Cmd+K`) -- fuzzy search for all actions, navigation, and data operations
- **Global Search** (`Cmd+F`) -- search across all entries in all timesheets
- **Native macOS menu bar** -- File (Export/Import DB, Batch PDF, Invoice), Edit, View (Fullscreen, Language), Window
- **Dark mode** -- follows system appearance or manual toggle (System/Light/Dark)
- **Keyboard navigation** -- arrow keys for timesheets, extensive shortcuts
- **Context menus** -- right-click on timesheets or entries for quick actions
- **Collapsible sidebar** with smooth animation
- **Shortcuts help** -- `Cmd+?` overlay showing all keyboard shortcuts
- **i18n** -- full internationalization with English and Norwegian across all 250+ UI strings

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | [Tauri v2](https://tauri.app) |
| Frontend | React 19 + TypeScript |
| Build | Vite 7 |
| Database | SQLite via `tauri-plugin-sql` |
| PDF | [pdf-lib](https://pdf-lib.js.org) |
| Excel | [SheetJS](https://sheetjs.com) |
| Window Detection | Core Graphics (macOS), Win32 (Windows), xdotool (Linux) |
| Testing | Vitest + React Testing Library |
| Styling | Custom CSS with CSS variables, dark mode via `prefers-color-scheme` + `data-theme` |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) >= 18
- [Rust](https://rustup.rs) >= 1.70

### Install & Run

```bash
# Install dependencies
npm install

# Run in development mode
npm run tauri dev

# Build for production
npm run tauri build

# Run tests
npm test
```

The production build outputs a `.dmg` (macOS), `.msi` (Windows), or `.deb`/`.AppImage` (Linux) in `src-tauri/target/release/bundle/`.

### Auto-Track Setup (macOS)

Auto-track requires **Screen Recording** permission to read window titles (no screen content is recorded):

1. Open PaperHours > Settings > IDE Integration
2. Enable auto-tracking
3. Click "Grant access" to open System Settings > Privacy & Security > Screen Recording
4. Add PaperHours to the allowed list
5. Restart PaperHours

On Windows and Linux, no additional permissions are needed.

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd+K` | Command palette |
| `Cmd+F` | Global search |
| `Cmd+\` | Toggle sidebar |
| `Cmd+S` | Generate PDF |
| `Cmd+D` | Add new entry row |
| `Cmd+V` | Paste entries (when not in input) |
| `Cmd+Z` | Undo |
| `Cmd+Shift+Z` | Redo |
| `Cmd+E` | Export database |
| `Cmd+I` | Import database |
| `Arrow Up/Down` | Navigate timesheets |
| `?` | Keyboard shortcuts help |
| `Double-click` | Edit entry in popup |

## Project Structure

```
src/
  App.tsx                        # Root component, routing, menu events
  i18n.tsx                       # React context for internationalization
  types/models.ts                # TypeScript interfaces & currencies
  locales/
    en.json                      # English translations (250+ keys)
    no.json                      # Norwegian translations
  services/
    database.ts                  # SQLite CRUD, import/export, activity log
    pdfRenderer.ts               # PDF generation (pdf-lib)
    invoiceRenderer.ts           # Invoice PDF generation
    clipboardParser.ts           # Smart paste & column detection
    togglImporter.ts             # Toggl/Clockify CSV import
    webhooks.ts                  # Webhook HTTP POST with HMAC signing
    cloudSync.ts                 # Cloud sync push/pull
    strings.ts                   # i18n loader from JSON locales
    formatHours.ts               # Hour display formatting
  hooks/
    useTimer.ts                  # Timer + Pomodoro with pause/resume
    useAutoTrack.ts              # IDE window detection + daily time log
    useUndoRedo.ts               # Undo/redo action stack
    useReminder.ts               # Smart reminders with timezone & work days
  components/
    AutoTrackPanel.tsx           # Dashboard auto-tracked time panel
    AutoTrackSettings.tsx        # Settings UI for auto-track config
    sidebar/
      TimesheetListView.tsx      # Timesheet list with period display
      HomeSidebarView.tsx        # Home actions, goals, shortcuts
      StatsSidebarView.tsx       # Statistics filters + goals
      CalendarSidebarView.tsx    # Mini calendar, stats, project filter
      SettingsSidebarView.tsx    # Settings section navigation
      ProjectListView.tsx        # Project manager modal
    detail/
      TimesheetEditorView.tsx    # Main editor with status workflow
      HeaderSectionView.tsx      # Logo, fields, period
      TimerBarView.tsx           # Timer UI
      TimeEntryTableView.tsx     # Entry table with drag & drop
      EntryEditPopup.tsx         # Entry editor with tags & autocomplete
      ColumnMappingView.tsx      # Import column mapper
      PDFPreviewView.tsx         # PDF preview + save
      TagPicker.tsx              # Tag assignment popup
    DashboardView.tsx            # Home dashboard
    StatisticsView.tsx           # Analytics with charts
    CalendarView.tsx             # Monthly calendar grid
    ComparisonView.tsx           # Period comparison
    HeatmapView.tsx              # GitHub-style year heatmap
    CommandPalette.tsx           # Cmd+K command palette
    GlobalSearch.tsx             # Cmd+F search overlay
    ActivityLogView.tsx          # Activity log modal
    AgendaPanel.tsx              # Weekly task checklist
    DailyNotesPanel.tsx          # Rich daily notes
    SettingsView.tsx             # Settings page
    BurndownChart.tsx            # Goal burndown charts
    ReportBuilder.tsx            # Custom report builder
    FocusMode.tsx                # Fullscreen distraction-free timer
    ShortcutsHelp.tsx            # Keyboard shortcuts overlay
    OnboardingWizard.tsx         # First-launch guided setup
    detail/
      TemplatesPanel.tsx         # Entry templates save/apply
      RecurringPanel.tsx         # Recurring entries config
  test/
    setup.ts                     # Test setup & Tauri mocks
    strings.test.ts              # i18n tests
    models.test.ts               # Model & utility tests
    components.test.tsx          # Component render tests
    features.test.ts             # Feature-specific tests
  styles/
    app.css                      # All styles, themes, animations
src-tauri/
  src/lib.rs                     # Rust: plugins, menu bar, window detection, tray
  tauri.conf.json                # App config
  Cargo.toml                     # Rust dependencies
```

## Contributing

Contributions are welcome! Please read the [Contributing Guide](CONTRIBUTING.md) before submitting a pull request.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for a list of changes.

## License

AGPL-3.0 -- see [LICENSE](LICENSE) for details.
