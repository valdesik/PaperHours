import { useState, useEffect } from "react";
import { useI18n } from "../../i18n";
import type { TimesheetStatus } from "../../types/models";
import {
  createTimeEntry,
  updateTimesheet,
  duplicateWeekEntries,
} from "../../services/database";
import { useTimer } from "../../hooks/useTimer";
import { useTimesheetData } from "../../hooks/useTimesheetData";
import { useExport } from "../../hooks/useExport";
import {
  autoParse,
  parseRaw,
  parseWithMapping,
} from "../../services/clipboardParser";
import type { RawTableData } from "../../services/clipboardParser";
import { parseTogglCSV } from "../../services/togglImporter";
import * as XLSX from "xlsx";

import HeaderSectionView from "./HeaderSectionView";
import TimerBarView from "./TimerBarView";
import TimeEntryTableView from "./TimeEntryTableView";
import ColumnMappingView from "./ColumnMappingView";
import PDFPreviewView from "./PDFPreviewView";
import TemplatesPanel from "./TemplatesPanel";
import RecurringPanel from "./RecurringPanel";
import FavoritesPanel from "./FavoritesPanel";
import FocusMode from "../FocusMode";
import { IconChevronDown } from "../Icons";

interface Props {
  timesheetId: string;
  onDataChanged: () => void;
}

export default function TimesheetEditorView({
  timesheetId,
  onDataChanged,
}: Props) {
  const t = useI18n();

  const {
    timesheet,
    entries,
    projects,
    load,
    handleTimesheetUpdate,
    handleUpdateEntry,
    handleAddRow,
    handleDeleteEntry,
    handleDeleteEntries,
    handleReorder,
    handleDuplicateEntry,
    handleStatusChange,
    undoRedo,
  } = useTimesheetData(timesheetId, onDataChanged);

  const { handleExportCSV, handleExportExcel } = useExport(timesheet, entries);

  const timer = useTimer();

  const [showPDFPreview, setShowPDFPreview] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showRecurring, setShowRecurring] = useState(false);
  const [showFocus, setShowFocus] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [mappingData, setMappingData] = useState<{
    raw: RawTableData;
    text: string;
  } | null>(null);

  useEffect(() => {
    load();
    timer.reset();
  }, [timesheetId]);

  async function addParsedEntries(
    parsed: { date: Date; description: string; hours: number }[]
  ) {
    for (const p of parsed) {
      await createTimeEntry({
        timesheetId,
        date: p.date.toISOString(),
        descriptionText: p.description,
        hours: p.hours,
      });
    }
    if (parsed.length > 0) {
      const dates = parsed.map((p) => p.date.getTime());
      const minDate = new Date(Math.min(...dates));
      const maxDate = new Date(Math.max(...dates));
      const currentFrom = new Date(timesheet?.periodFrom ?? "");
      const currentTo = new Date(timesheet?.periodTo ?? "");

      const newFrom =
        currentFrom < minDate && entries.length > 0 ? currentFrom : minDate;
      const newTo = currentTo > maxDate && entries.length > 0 ? currentTo : maxDate;

      await updateTimesheet(timesheetId, {
        periodFrom: newFrom.toISOString(),
        periodTo: newTo.toISOString(),
      });
    }
    await load();
    onDataChanged();
  }

  async function handlePaste() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return;

      // Try generic auto-parse
      const parsed = autoParse(text);
      if (parsed && parsed.length > 0) {
        await addParsedEntries(parsed);
        return;
      }

      // Try Toggl/Clockify CSV
      const togglParsed = parseTogglCSV(text);
      if (togglParsed.length > 0) {
        await addParsedEntries(togglParsed);
        return;
      }

      // Fallback to column mapping
      const raw = parseRaw(text);
      if (raw && raw.headers.length >= 2) {
        setMappingData({ raw, text });
      }
    } catch {
      alert(t.couldNotReadClipboard);
    }
  }

  async function handleImportFile() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,.tsv,.txt,.xlsx,.xls";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;

      let text: string;

      if (
        file.name.endsWith(".xlsx") ||
        file.name.endsWith(".xls")
      ) {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer);
        const ws = wb.Sheets[wb.SheetNames[0]];
        text = XLSX.utils.sheet_to_csv(ws, { FS: "\t" });
      } else {
        text = await file.text();
      }

      const parsed = autoParse(text);
      if (parsed && parsed.length > 0) {
        await addParsedEntries(parsed);
        return;
      }

      const raw = parseRaw(text);
      if (raw && raw.headers.length >= 2) {
        setMappingData({ raw, text });
      } else {
        alert(t.couldNotParseFile);
      }
    };
    input.click();
  }

  async function handleMappingConfirm(
    dateCol: number,
    descCol: number,
    hoursCol: number
  ) {
    if (!mappingData) return;
    const parsed = parseWithMapping(
      mappingData.text,
      dateCol,
      descCol,
      hoursCol
    );
    if (parsed.length > 0) {
      await addParsedEntries(parsed);
    }
    setMappingData(null);
  }

  async function handleTimerAddEntry() {
    const result = timer.getResult();
    if (result && timesheet) {
      await createTimeEntry({
        timesheetId,
        date: result.startDate.toISOString(),
        descriptionText: result.description,
        hours: result.hours,
        isTimerEntry: true,
        timerStartDate: result.startDate.toISOString(),
      });
      timer.setDescription("");
      await load();
      onDataChanged();
    }
  }

  async function handleDuplicateWeek() {
    const count = await duplicateWeekEntries(timesheetId);
    if (count === 0) return;
    await load();
    onDataChanged();
  }

  // Drag & drop
  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const text = e.dataTransfer.getData("text/plain");
    if (text) {
      const parsed = autoParse(text);
      if (parsed && parsed.length > 0) {
        addParsedEntries(parsed);
        return;
      }
      const raw = parseRaw(text);
      if (raw && raw.headers.length >= 2) {
        setMappingData({ raw, text });
      }
      return;
    }

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      const reader = new FileReader();
      if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
        reader.onload = async () => {
          const buffer = reader.result as ArrayBuffer;
          const wb = XLSX.read(buffer);
          const ws = wb.Sheets[wb.SheetNames[0]];
          const csv = XLSX.utils.sheet_to_csv(ws, { FS: "\t" });
          const parsed = autoParse(csv);
          if (parsed && parsed.length > 0) {
            await addParsedEntries(parsed);
          } else {
            const raw = parseRaw(csv);
            if (raw && raw.headers.length >= 2) {
              setMappingData({ raw, text: csv });
            }
          }
        };
        reader.readAsArrayBuffer(file);
      } else {
        reader.onload = async () => {
          const text = reader.result as string;
          const parsed = autoParse(text);
          if (parsed && parsed.length > 0) {
            await addParsedEntries(parsed);
          } else {
            const raw = parseRaw(text);
            if (raw && raw.headers.length >= 2) {
              setMappingData({ raw, text });
            }
          }
        };
        reader.readAsText(file);
      }
    }
  }

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        setShowPDFPreview(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "d") {
        e.preventDefault();
        handleAddRow();
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === "v" || e.key === "V")) {
        const active = document.activeElement;
        const isInput = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;
        if (!isInput || e.shiftKey) {
          e.preventDefault();
          handlePaste();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [timesheetId, timesheet, entries]);

  if (!timesheet) {
    return <div className="empty-detail">{t.loading}</div>;
  }

  return (
    <div
      className="detail-scroll"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <div>
        <div className="section">
          <HeaderSectionView
            timesheet={timesheet}
            projects={projects}
            onUpdate={handleTimesheetUpdate}
          />
        </div>

        {/* Status bar */}
        <div className="ts-status-bar">
          <div className="ts-status-steps">
            {(["draft", "submitted", "approved"] as TimesheetStatus[]).map((s) => {
              const current = timesheet.status || "draft";
              const order = { draft: 0, submitted: 1, approved: 2 };
              const isActive = s === current;
              const isDone = order[s] < order[current];
              return (
                <button
                  key={s}
                  className={`ts-status-step ${isActive ? "ts-step-active" : ""} ${isDone ? "ts-step-done" : ""}`}
                  onClick={() => handleStatusChange(s)}
                >
                  {isDone && (
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.5L5 9l4.5-6" /></svg>
                  )}
                  {{ draft: t.draft, submitted: t.submitted, approved: t.approved }[s]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="section-divider" />

        <div className="section">
          <TimerBarView
            isRunning={timer.isRunning}
            isPaused={timer.isPaused}
            formattedElapsed={timer.formattedElapsed}
            roundedHours={timer.roundedHours}
            description={timer.description}
            mode={timer.mode}
            pomodoroPhase={timer.pomodoroPhase}
            pomodoroCount={timer.pomodoroCount}
            onDescriptionChange={timer.setDescription}
            onStart={timer.start}
            onPause={timer.pause}
            onAddEntry={handleTimerAddEntry}
            onReset={timer.reset}
            onToggleMode={timer.toggleMode}
          />
        </div>

        <div className="section-divider" />

        <div className="section">
          <TimeEntryTableView
            entries={entries}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onDeleteEntries={handleDeleteEntries}
            onDuplicateEntry={handleDuplicateEntry}
            onReorder={handleReorder}
          />
        </div>

        <div className="section-divider" />

        <div className="action-bar">
          {/* Primary actions */}
          <div className="action-group">
            <button className="btn btn-sm" onClick={handleAddRow} title={t.addRow}>+ Row</button>
            <button className="btn btn-sm" onClick={handlePaste} title={t.paste}>Paste</button>
            <button className="btn btn-sm" onClick={handleImportFile} title={t.import_}>Import</button>
          </div>

          <span className="action-divider" />

          {/* History */}
          <div className="action-group">
            <button className="btn btn-sm btn-icon" onClick={undoRedo.undo} disabled={!undoRedo.canUndo} title="Undo (Cmd+Z)">&#x21A9;</button>
            <button className="btn btn-sm btn-icon" onClick={undoRedo.redo} disabled={!undoRedo.canRedo} title="Redo (Cmd+Shift+Z)">&#x21AA;</button>
          </div>

          <span className="action-divider" />

          {/* Tools dropdown */}
          <div className="generate-dropdown">
            <button className="btn btn-sm">
              Tools <IconChevronDown />
            </button>
            <div className="generate-menu">
              <button className="generate-menu-item" onClick={() => setShowTemplates((v) => !v)}>Templates</button>
              <button className="generate-menu-item" onClick={() => setShowRecurring((v) => !v)}>Recurring</button>
              <button className="generate-menu-item" onClick={() => setShowFavorites((v) => !v)}>Favorites</button>
              <button className="generate-menu-item" onClick={handleDuplicateWeek}>Duplicate Week</button>
              <button className="generate-menu-item" onClick={() => setShowFocus(true)}>Focus Mode</button>
            </div>
          </div>

          {/* Export dropdown */}
          <div className="action-bar-right">
            <div className="generate-dropdown">
              <button className="btn btn-primary btn-sm generate-btn" onClick={() => setShowPDFPreview(true)}>
                {t.generatePDF} <IconChevronDown />
              </button>
              <div className="generate-menu">
                <button className="generate-menu-item" onClick={() => setShowPDFPreview(true)}>PDF</button>
                <button className="generate-menu-item" onClick={handleExportExcel}>Excel</button>
                <button className="generate-menu-item" onClick={handleExportCSV}>CSV</button>
                <button className="generate-menu-item" onClick={() => window.print()}>{t.print}</button>
              </div>
            </div>
          </div>
        </div>

        {showTemplates && (
          <div style={{ marginTop: 12 }}>
            <TemplatesPanel
              currentDescriptions={entries.map((e) => e.descriptionText).filter(Boolean)}
              onApply={async (descs) => {
                for (const desc of descs) {
                  await createTimeEntry({ timesheetId, descriptionText: desc });
                }
                await load();
                onDataChanged();
              }}
            />
          </div>
        )}

        {showRecurring && (
          <div style={{ marginTop: 12 }}>
            <RecurringPanel timesheetId={timesheetId} />
          </div>
        )}

        {showFavorites && (
          <div style={{ marginTop: 12 }}>
            <FavoritesPanel
              onAddEntry={async (description, hours, _projectId) => {
                await createTimeEntry({
                  timesheetId,
                  descriptionText: description,
                  hours,
                  date: new Date().toISOString(),
                });
                await load();
                onDataChanged();
              }}
            />
          </div>
        )}
      </div>

      {showPDFPreview && (
        <PDFPreviewView
          timesheet={timesheet}
          entries={entries}
          onClose={() => setShowPDFPreview(false)}
        />
      )}

      {mappingData && (
        <ColumnMappingView
          data={mappingData.raw}
          onConfirm={handleMappingConfirm}
          onCancel={() => setMappingData(null)}
        />
      )}

      {showFocus && (
        <FocusMode
          onClose={() => setShowFocus(false)}
          onAddEntry={async (desc, hours) => {
            await createTimeEntry({
              timesheetId,
              descriptionText: desc,
              hours,
              isTimerEntry: true,
              date: new Date().toISOString(),
            });
            await load();
            onDataChanged();
          }}
        />
      )}
    </div>
  );
}
