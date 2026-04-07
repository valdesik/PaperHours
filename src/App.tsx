import { useState, useCallback, useEffect, useMemo, lazy, Suspense } from "react";
import { useReminder } from "./hooks/useReminder";
import { useOvertimeAlert } from "./hooks/useOvertimeAlert";
import { save, open, message, ask } from "@tauri-apps/plugin-dialog";
import { writeTextFile, readTextFile, writeFile } from "@tauri-apps/plugin-fs";
import { join } from "@tauri-apps/api/path";
import { listen } from "@tauri-apps/api/event";
import { exportDatabase, importDatabase, deleteAllTimesheets, getAllTimesheets, getTimesheetEntries, createTimesheet, createTimeEntry, applyRecurringEntries } from "./services/database";
import { renderPDF } from "./services/pdfRenderer";
import type { AppLanguage } from "./types/models";
import TimesheetListView from "./components/sidebar/TimesheetListView";
import HomeSidebarView from "./components/sidebar/HomeSidebarView";
import StatsSidebarView from "./components/sidebar/StatsSidebarView";
import type { StatsFilters } from "./components/sidebar/StatsSidebarView";
import TimesheetEditorView from "./components/detail/TimesheetEditorView";
import StatisticsView from "./components/StatisticsView";
import DashboardView from "./components/DashboardView";
import CalendarView from "./components/CalendarView";
import CalendarSidebarView from "./components/sidebar/CalendarSidebarView";
import SettingsView from "./components/SettingsView";
import SettingsSidebarView from "./components/sidebar/SettingsSidebarView";
import TasksSidebarView from "./components/sidebar/TasksSidebarView";
import ReportsSidebarView from "./components/sidebar/ReportsSidebarView";
import ActivityLogView from "./components/ActivityLogView";
import GlobalSearch from "./components/GlobalSearch";
import CommandPalette from "./components/CommandPalette";
import type { Command } from "./components/CommandPalette";
import ShortcutsHelp from "./components/ShortcutsHelp";
import OnboardingWizard from "./components/OnboardingWizard";
import ErrorBoundary from "./components/ErrorBoundary";
import { LoadingPage } from "./components/LoadingSpinner";
import ToastContainer from "./components/ToastContainer";
import { useToast } from "./hooks/useToast";
const ReportBuilder = lazy(() => import("./components/ReportBuilder"));
const KanbanBoard = lazy(() => import("./components/KanbanBoard"));
const FocusMode = lazy(() => import("./components/FocusMode"));
import { IconHome, IconDocument, IconChart, IconCalendar, IconReport, IconSettings, IconSidebar } from "./components/Icons";
import { I18nProvider, useI18n } from "./i18n";
import { useAutoTrack } from "./hooks/useAutoTrack";
import AutoTrackPanel from "./components/AutoTrackPanel";
import { getAllProjects } from "./services/database";
import type { Project } from "./types/models";
import "./styles/app.css";

type Tab = "dashboard" | "timesheets" | "statistics" | "calendar" | "tasks" | "reports" | "settings";

export default function App() {
  const [appLanguage, setAppLanguage] = useState<AppLanguage>(
    () => (localStorage.getItem("appLanguage") as AppLanguage) || "en"
  );
  return (
    <I18nProvider lang={appLanguage}>
      <AppInner appLanguage={appLanguage} setAppLanguage={setAppLanguage} />
    </I18nProvider>
  );
}

function AppInner({ appLanguage, setAppLanguage }: { appLanguage: AppLanguage; setAppLanguage: (l: AppLanguage) => void }) {
  const t = useI18n();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [showSearch, setShowSearch] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showActivityLog, setShowActivityLog] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showGlobalFocus, setShowGlobalFocus] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () => localStorage.getItem("onboardingDone") !== "true"
  );
  const [settingsSection, setSettingsSection] = useState("language");
  const [taskFilterProject, setTaskFilterProject] = useState<string | null>(null);
  const [taskFilterPriority, setTaskFilterPriority] = useState<string | null>(null);
  const [reportConfig, setReportConfig] = useState<string | undefined>(undefined);
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calProjectFilter, setCalProjectFilter] = useState<string | null>(null);
  const [statsFilters, setStatsFilters] = useState<StatsFilters>({
    year: new Date().getFullYear(),
    month: null,
    projectId: null,
    dateFrom: null,
    dateTo: null,
  });

  useReminder();
  useOvertimeAlert();

  const [autoTrackProjects, setAutoTrackProjects] = useState<Project[]>([]);
  useEffect(() => { getAllProjects().then(setAutoTrackProjects); }, [refreshTrigger]);
  const autoTrack = useAutoTrack(autoTrackProjects);

  // Apply recurring entries on startup
  useEffect(() => { applyRecurringEntries(); }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshTrigger((n) => n + 1);
  }, []);

  const handleExport = useCallback(async () => {
    const json = await exportDatabase();
    const path = await save({
      defaultPath: "timesheets-backup.json",
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (path) {
      await writeTextFile(path, json);
      await message(t.databaseExported, { title: t.export_, kind: "info" });
    }
  }, []);

  const handleImport = useCallback(async () => {
    const path = await open({
      filters: [{ name: "JSON", extensions: ["json"] }],
      multiple: false,
    });
    if (!path) return;

    const json = await readTextFile(path as string);
    const result = await importDatabase(json);
    await message(
      `Projects added: ${result.projectsAdded}\nTimesheets added: ${result.timesheetsAdded}\nEntries added: ${result.entriesAdded}\nDuplicates skipped: ${result.duplicatesSkipped}`,
      { title: t.importComplete, kind: "info" }
    );
    triggerRefresh();
  }, [triggerRefresh]);

  const handleBatchPDF = useCallback(async () => {
    const dir = await open({ directory: true, title: t.chooseFolderPDF });
    if (!dir) return;
    const timesheets = await getAllTimesheets();
    if (timesheets.length === 0) { await message(t.noTimesheetsExport, { title: t.batchExport, kind: "info" }); return; }
    let count = 0;
    for (const ts of timesheets) {
      const entries = await getTimesheetEntries(ts.id);
      if (entries.length === 0) continue;
      const lang = (ts.language || "en") as AppLanguage;
      const bytes = await renderPDF(ts, entries, lang, false);
      const name = (ts.fileName || ts.personName || "timesheet").replace(/[^a-zA-Z0-9._\- ]/g, "");
      await writeFile(await join(dir as string, `${name}.pdf`), bytes);
      count++;
    }
    await message(`${t.exportedPDFs} (${count})`, { title: t.batchExport, kind: "info" });
  }, []);

  const handleGenerateInvoice = useCallback(async () => {
    const { renderInvoice } = await import("./services/invoiceRenderer");
    const { getAllProjects: getProjs } = await import("./services/database");
    const projs = await getProjs();
    const withRate = projs.filter((p) => p.hourlyRate > 0);
    if (withRate.length === 0) { await message("No projects with hourly rate.", { title: "Invoice", kind: "info" }); return; }
    const dir = await open({ directory: true, title: "Choose folder for invoices" });
    if (!dir) return;
    let count = 0;
    const allTs = await getAllTimesheets();
    const authorName = localStorage.getItem("lastPersonName") ?? "";
    for (const proj of withRate) {
      const projectTs = allTs.filter((ts) => ts.projectId === proj.id);
      const allEntries = [];
      for (const ts of projectTs) allEntries.push(...(await getTimesheetEntries(ts.id)));
      if (allEntries.length === 0) continue;
      const invoiceNum = `INV-${proj.name.substring(0, 3).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
      const bytes = await renderInvoice(proj, allEntries, authorName, invoiceNum);
      const name = `Invoice-${proj.name}`.replace(/[^a-zA-Z0-9._\- ]/g, "");
      await writeFile(await join(dir as string, `${name}.pdf`), bytes);
      count++;
    }
    await message(`Generated ${count} invoice(s).`, { title: "Invoice", kind: "info" });
  }, []);

  const handleDeleteAll = useCallback(async () => {
    const yes = await ask(t.deleteAllConfirm, { title: t.deleteAll, kind: "warning" });
    if (!yes) return;
    await deleteAllTimesheets();
    setSelectedId(null);
    triggerRefresh();
  }, [triggerRefresh, t]);

  useEffect(() => {
    const unlisten = listen<string>("menu-event", (event) => {
      if (event.payload === "export_db") handleExport();
      if (event.payload === "import_db") handleImport();
      if (event.payload === "batch_pdf") handleBatchPDF();
      if (event.payload === "generate_invoice") handleGenerateInvoice();
      if (event.payload === "delete_all") handleDeleteAll();
      if (event.payload === "lang_en") { setAppLanguage("en"); localStorage.setItem("appLanguage", "en"); }
      if (event.payload === "lang_no") { setAppLanguage("no"); localStorage.setItem("appLanguage", "no"); }
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, [handleExport, handleImport, handleBatchPDF, handleGenerateInvoice, handleDeleteAll]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setSidebarVisible((v) => !v);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "f") {
        e.preventDefault();
        setShowSearch(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      }
      if (e.key === "?" && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "F") {
        e.preventDefault();
        setShowGlobalFocus(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleNewTimesheet = useCallback(async () => {
    const ts = await createTimesheet({ language: appLanguage });
    setSelectedId(ts.id);
    setActiveTab("timesheets");
    triggerRefresh();
  }, [triggerRefresh, appLanguage]);

  const commands: Command[] = useMemo(
    () => [
      { id: "new-timesheet", label: t.newTimesheet, shortcut: "", section: t.create, icon: "\u002B", action: handleNewTimesheet },
      { id: "search", label: t.searchEntries, shortcut: "\u2318F", section: t.navigation, icon: "\uD83D\uDD0D", action: () => setShowSearch(true) },
      { id: "tab-dashboard", label: t.goToDashboard, shortcut: "", section: t.navigation, icon: "\uD83C\uDFE0", action: () => setActiveTab("dashboard") },
      { id: "tab-timesheets", label: t.goToTimesheets, shortcut: "", section: t.navigation, icon: "\uD83D\uDCC4", action: () => setActiveTab("timesheets") },
      { id: "tab-stats", label: t.goToStatistics, shortcut: "", section: t.navigation, icon: "\uD83D\uDCCA", action: () => setActiveTab("statistics") },
      { id: "tab-calendar", label: t.goToCalendar, shortcut: "", section: t.navigation, icon: "\uD83D\uDCC5", action: () => setActiveTab("calendar") },
      { id: "toggle-sidebar", label: t.toggleSidebar, shortcut: "\u2318\\", section: t.navigation, icon: "\u2630", action: () => setSidebarVisible((v) => !v) },
      { id: "export-db", label: t.exportDatabase, shortcut: "", section: t.data, icon: "\uD83D\uDCE4", action: handleExport },
      { id: "import-db", label: t.importDatabase, shortcut: "", section: t.data, icon: "\uD83D\uDCE5", action: handleImport },
      { id: "batch-pdf", label: t.exportAllPDF, shortcut: "", section: t.data, icon: "\uD83D\uDCC1", action: handleBatchPDF },
      { id: "activity-log", label: t.activityLog, shortcut: "", section: t.data, icon: "\uD83D\uDCCB", action: () => setShowActivityLog(true) },
    ],
    [handleNewTimesheet, handleExport, handleImport, handleBatchPDF, t]
  );

  return (
    <ErrorBoundary>
    <div className="app-layout">
      <div className={`sidebar ${sidebarVisible ? "" : "sidebar-hidden"}`}>
        <div style={{ padding: "8px 12px 0" }}>
          <div className="sidebar-tabs">
            <button className={`sidebar-tab ${activeTab === "dashboard" ? "active" : ""}`} onClick={() => setActiveTab("dashboard")} title={t.home}>
              <IconHome />
            </button>
            <button className={`sidebar-tab ${activeTab === "timesheets" ? "active" : ""}`} onClick={() => setActiveTab("timesheets")} title={t.timesheets}>
              <IconDocument />
            </button>
            <button className={`sidebar-tab ${activeTab === "statistics" ? "active" : ""}`} onClick={() => setActiveTab("statistics")} title={t.stats}>
              <IconChart />
            </button>
            <button className={`sidebar-tab ${activeTab === "calendar" ? "active" : ""}`} onClick={() => setActiveTab("calendar")} title={t.calendar}>
              <IconCalendar />
            </button>
            <button className={`sidebar-tab ${activeTab === "tasks" ? "active" : ""}`} onClick={() => setActiveTab("tasks")} title="Tasks">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="12" height="12" rx="2"/><path d="M5.5 5.5h5M5.5 8h5M5.5 10.5h3"/></svg>
            </button>
            <button className={`sidebar-tab ${activeTab === "reports" ? "active" : ""}`} onClick={() => setActiveTab("reports")} title="Reports">
              <IconReport />
            </button>
          </div>
        </div>

        {activeTab === "dashboard" && (
          <HomeSidebarView
            onNewTimesheet={handleNewTimesheet}
            onSearch={() => setShowSearch(true)}
            onSelectTimesheet={(id) => { setSelectedId(id); setActiveTab("timesheets"); }}
            refreshTrigger={refreshTrigger}
          />
        )}

        {activeTab === "timesheets" && (
          <TimesheetListView
            selectedId={selectedId}
            onSelect={setSelectedId}
            refreshTrigger={refreshTrigger}
            onDataChanged={triggerRefresh}
          />
        )}

        {activeTab === "statistics" && (
          <StatsSidebarView
            filters={statsFilters}
            onFiltersChange={setStatsFilters}
            refreshTrigger={refreshTrigger}
          />
        )}

        {activeTab === "calendar" && (
          <CalendarSidebarView
            year={calYear}
            month={calMonth}
            onYearChange={setCalYear}
            onMonthChange={setCalMonth}
            filterProjectId={calProjectFilter}
            onFilterProjectChange={setCalProjectFilter}
          />
        )}

        {activeTab === "tasks" && (
          <TasksSidebarView
            filterProject={taskFilterProject}
            onFilterProject={setTaskFilterProject}
            filterPriority={taskFilterPriority}
            onFilterPriority={setTaskFilterPriority}
          />
        )}

        {activeTab === "reports" && (
          <ReportsSidebarView onLoadReport={setReportConfig} />
        )}

        {activeTab === "settings" && (
          <SettingsSidebarView
            activeSection={settingsSection}
            onSectionChange={setSettingsSection}
          />
        )}
      </div>

      <div className="detail-panel">
        <div className="detail-toolbar">
          <button
            className="btn-toolbar"
            onClick={() => setSidebarVisible((v) => !v)}
            title={sidebarVisible ? "Hide Sidebar (Cmd+\\)" : "Show Sidebar (Cmd+\\)"}
          >
            <IconSidebar size={16} />
          </button>
          <div style={{ flex: 1 }} />
          {autoTrack.config.enabled && (() => {
            const totalSec = Object.values(autoTrack.dailyLog.projects).reduce((a, b) => a + b, 0);
            const h = Math.floor(totalSec / 3600);
            const m = Math.floor((totalSec % 3600) / 60);
            const timeStr = h > 0 ? `${h}h${m > 0 ? ` ${m}m` : ""}` : m > 0 ? `${m}m` : "";
            return (
              <div
                className="auto-track-indicator"
                title={autoTrack.state.isTracking
                  ? `Tracking: ${autoTrack.state.detectedProjectName ?? "unknown"} in ${autoTrack.state.currentApp}`
                  : "Auto-track enabled"}
              >
                <span className={`auto-track-dot ${autoTrack.state.isTracking ? "" : "auto-track-dot--idle"}`} />
                <span className="auto-track-label">
                  {autoTrack.state.isTracking
                    ? autoTrackProjects.find((p) => p.id === autoTrack.state.currentProject)?.name ?? autoTrack.state.detectedProjectName
                    : "Idle"}
                </span>
                {timeStr && <span style={{ opacity: 0.7, fontSize: 10, marginLeft: 2 }}>{timeStr}</span>}
              </div>
            );
          })()}
          <button
            className={`btn-toolbar ${activeTab === "settings" ? "btn-toolbar-active" : ""}`}
            onClick={() => setActiveTab(activeTab === "settings" ? "dashboard" : "settings")}
            title={t.settings}
          >
            <IconSettings size={16} />
          </button>
        </div>

        {activeTab === "dashboard" ? (
          <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, overflow: "hidden" }}>
            {autoTrack.config.enabled && (
              <div style={{ padding: "12px 20px 0", flexShrink: 0 }}>
                <AutoTrackPanel
                  dailyLog={autoTrack.dailyLog}
                  onLogCleared={autoTrack.clearLog}
                  onEntryCreated={triggerRefresh}
                  onProjectLogged={autoTrack.resetProjectLog}
                />
              </div>
            )}
            <DashboardView onSelectTimesheet={(id) => { setSelectedId(id); setActiveTab("timesheets"); }} />
          </div>
        ) : activeTab === "calendar" ? (
          <CalendarView
            onSelectTimesheet={(id) => { setSelectedId(id); setActiveTab("timesheets"); }}
            year={calYear}
            month={calMonth}
            onYearChange={setCalYear}
            onMonthChange={setCalMonth}
            filterProjectId={calProjectFilter}
          />
        ) : activeTab === "statistics" ? (
          <StatisticsView filters={statsFilters} onFiltersChange={setStatsFilters} />
        ) : activeTab === "tasks" ? (
          <Suspense fallback={<LoadingPage />}><KanbanBoard onGoSettings={(s) => { setActiveTab("settings"); setSettingsSection(s); }} /></Suspense>
        ) : activeTab === "reports" ? (
          <Suspense fallback={<LoadingPage />}><ReportBuilder initialConfig={reportConfig} /></Suspense>
        ) : activeTab === "settings" ? (
          <SettingsView
            appLanguage={appLanguage}
            onLanguageChange={(lang) => { setAppLanguage(lang); localStorage.setItem("appLanguage", lang); }}
            activeSection={settingsSection}
          />
        ) : selectedId ? (
          <TimesheetEditorView
            key={selectedId}
            timesheetId={selectedId}
            onDataChanged={triggerRefresh}
          />
        ) : (
          <div className="empty-detail">
            <div className="icon">&#128196;</div>
            <div style={{ fontSize: 16, fontWeight: 500 }}>
              {t.noTimesheetSelected}
            </div>
            <div>{t.selectOrCreate}</div>
          </div>
        )}
      </div>

      {showSearch && (
        <GlobalSearch
          onClose={() => setShowSearch(false)}
          onSelectTimesheet={(id) => {
            setSelectedId(id);
            setActiveTab("timesheets");
          }}
        />
      )}

      {showCommandPalette && (
        <CommandPalette
          onClose={() => setShowCommandPalette(false)}
          commands={commands}
        />
      )}

      {showActivityLog && (
        <ActivityLogView onClose={() => setShowActivityLog(false)} />
      )}

      {showShortcuts && (
        <ShortcutsHelp onClose={() => setShowShortcuts(false)} />
      )}

      {showOnboarding && (
        <OnboardingWizard onComplete={() => setShowOnboarding(false)} />
      )}

      {showGlobalFocus && (<Suspense fallback={<LoadingPage />}>
        <FocusMode
          onClose={() => setShowGlobalFocus(false)}
          onAddEntry={async (desc, hours) => {
            await createTimeEntry({
              timesheetId: selectedId ?? "",
              descriptionText: desc,
              hours,
              isTimerEntry: true,
              date: new Date().toISOString(),
            });
            triggerRefresh();
          }}
        />
      </Suspense>)}
    </div>
    <ToastContainer toasts={toast.toasts} onDismiss={toast.dismiss} />
    </ErrorBoundary>
  );
}
