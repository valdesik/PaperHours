# Changelog

All notable changes to PaperHours will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-04-03

### Added

#### Auto-Track
- Automatic IDE window detection using native APIs (Core Graphics on macOS, Win32 on Windows, xdotool on Linux)
- Detects active project from window title of PhpStorm, VS Code, WebStorm, Xcode, and 10+ other IDEs
- Project matching: auto-matches IDE folder names to PaperHours projects, with manual mapping overrides
- Daily time accumulation per project, persisted across app restarts
- "Auto-tracked today" dashboard panel with per-project breakdown and "Add entry" buttons
- One-click entry creation: finds draft timesheet for the project or creates one automatically
- Smart hour merging: subsequent "Add entry" adds hours to existing today's entry instead of creating duplicates
- Toolbar indicator: green pulsing dot with project name when tracking, grey "Idle" when not in a tracked IDE
- Live preview in Settings showing real-time window detection and project matching
- Configurable tracked apps list, polling interval (10s--1min), and project name mappings
- macOS Screen Recording permission helper with "Grant access" button

### Changed

- Sidebar timesheet list now shows period (e.g. "March 2026") instead of author name
- Sidebar timesheet meta shows project name instead of creation date
- Database settings: config changes only saved on "Test Connection" click, with automatic rollback on failure
- Database connection: automatic fallback to SQLite if configured backend (MySQL/PostgreSQL) fails to connect
- Webhook signature header renamed from `X-Chrono-Signature` to `X-PaperHours-Signature`
- IDE integration config paths changed from `~/.chrono/` to `~/.paperhours/`

---

## [0.1.0] - 2026-04-03

### Added

#### Core
- Timesheet CRUD with project organization, color-coded categories, multi-currency hourly rates
- Multiple input methods: manual, clipboard paste with auto-detection, CSV/Excel import, drag & drop
- Smart column mapping with auto-detection and manual override
- Built-in timer with start/pause/resume, 15-minute rounding, Pomodoro mode (25/5)
- Task linking for Jira, Linear, GitHub URLs with auto-detect
- Drag & drop reorder entries
- Undo/Redo (Cmd+Z / Cmd+Shift+Z)
- Timesheet status workflow: Draft / Submitted / Approved
- Color-coded labels/tags on entries
- Entry comments with author attribution
- Entry templates: save and apply
- Recurring entries: daily/weekly auto-creation
- Focus mode: fullscreen distraction-free timer

#### PDF & Export
- Professional A4 PDF with logo, dark/light mode, multi-language (EN/NO)
- Multi-page with pagination and page numbers
- Optional signature & date fields
- Batch PDF export for all timesheets
- Invoice generation from project hourly rates
- CSV and Excel (.xlsx) export
- Print view

#### Dashboard
- Greeting with date and day streak counter
- Summary cards: Today, This Week, This Month, Projects
- Weekly chart with goal progress bars
- Burndown charts for weekly/monthly goals
- Project breakdown with earnings
- Today's activity and recent timesheets
- Weekly agenda with project grouping
- Daily notes with auto-save
- GitHub-style year heatmap

#### Statistics & Analytics
- Monthly, Weekly, Daily, and Compare view modes
- Stacked bar charts, donut chart, project breakdown
- Period comparison (month vs month)
- Daily activity table with expandable rows
- Filterable by year, month, project

#### Calendar
- Monthly grid with entries, project colors
- Mini month navigator, summary stats, project filter

#### Reports
- Custom report builder with date range, grouping, sorting, column toggle
- Saved report templates
- CSV export from reports

#### Settings
- App language (English / Norwegian) with JSON locale files
- Theme: System / Light / Dark
- PDF options: dark mode, signature toggle
- Weekly and monthly hour goals
- Default author name and position
- Labels management
- Smart reminders: configurable time, timezone, work days
- Webhooks: HTTP POST with HMAC-SHA256 signing
- Cloud sync: REST API integration (Neon/Supabase compatible)

#### UX
- Command Palette (Cmd+K)
- Global Search (Cmd+F)
- Keyboard shortcuts help (?)
- Native macOS menu bar with File, Edit, View, Window
- Dark mode following system appearance
- Arrow key navigation between timesheets
- Context menus on timesheets and entries
- Collapsible sidebar with animation
- Onboarding wizard for first launch
- System tray icon
- Toggl/Clockify CSV import

#### Infrastructure
- Tauri v2 + React 19 + TypeScript + Vite 7
- SQLite with migrations, cascade deletes, foreign keys
- JSON database backup/restore with duplicate detection
- Activity log
- i18n with 250+ localized strings (EN, NO)
- Vitest + React Testing Library
