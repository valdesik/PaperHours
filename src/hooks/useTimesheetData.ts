import { useState, useCallback, useRef } from "react";
import { useI18n } from "../i18n";
import type {
  Timesheet,
  TimeEntry,
  Project,
  TimesheetStatus,
} from "../types/models";
import {
  getTimesheet,
  getTimesheetEntries,
  getAllProjects,
  updateTimesheet,
  createTimeEntry,
  updateTimeEntry,
  deleteTimeEntry,
  deleteTimeEntries,
  reorderEntries,
  updateTimesheetStatus,
  logActivity,
} from "../services/database";
import { useUndoRedo } from "./useUndoRedo";

export function useTimesheetData(timesheetId: string, onDataChanged: () => void) {
  const t = useI18n();
  const [timesheet, setTimesheet] = useState<Timesheet | null>(null);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  const updateTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    const [ts, ents, projs] = await Promise.all([
      getTimesheet(timesheetId),
      getTimesheetEntries(timesheetId),
      getAllProjects(),
    ]);
    setTimesheet(ts);
    setEntries(ents);
    setProjects(projs);
  }, [timesheetId]);

  const undoRedo = useUndoRedo(useCallback(() => { load(); onDataChanged(); }, []));

  function handleTimesheetUpdate(data: Partial<Timesheet>) {
    setTimesheet((prev) => (prev ? { ...prev, ...data } : prev));

    if (updateTimeout.current) clearTimeout(updateTimeout.current);
    updateTimeout.current = setTimeout(async () => {
      await updateTimesheet(timesheetId, data);
      onDataChanged();
    }, 400);
  }

  function updatePeriodFromEntries(ents: TimeEntry[]) {
    if (ents.length === 0) return;
    const dates = ents.map((e) => new Date(e.date).getTime());
    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));
    handleTimesheetUpdate({
      periodFrom: minDate.toISOString(),
      periodTo: maxDate.toISOString(),
    });
  }

  async function handleAddRow() {
    const newEntry = await createTimeEntry({ timesheetId });
    undoRedo.push({
      label: "Add Row",
      undo: async () => { await deleteTimeEntry(newEntry.id); },
      redo: async () => { await createTimeEntry({ ...newEntry, timesheetId }); },
    });
    await load();
    onDataChanged();
  }

  async function handleUpdateEntry(id: string, data: Partial<TimeEntry>) {
    const prev = entries.find((e) => e.id === id);
    const prevData: Partial<TimeEntry> = {};
    for (const key of Object.keys(data) as (keyof TimeEntry)[]) {
      if (prev) (prevData as any)[key] = prev[key];
    }
    undoRedo.push({
      label: "Edit Entry",
      undo: async () => { await updateTimeEntry(id, prevData); },
      redo: async () => { await updateTimeEntry(id, data); },
    });

    const updated = entries.map((e) => (e.id === id ? { ...e, ...data } : e));
    setEntries(updated);
    await updateTimeEntry(id, data);

    if (data.date) {
      updatePeriodFromEntries(updated);
    }
    onDataChanged();
  }

  async function handleDeleteEntry(id: string) {
    const deleted = entries.find((e) => e.id === id);
    undoRedo.push({
      label: "Delete Entry",
      undo: async () => { if (deleted) await createTimeEntry({ ...deleted, timesheetId }); },
      redo: async () => { await deleteTimeEntry(id); },
    });
    await deleteTimeEntry(id);
    const ents = await getTimesheetEntries(timesheetId);
    setEntries(ents);
    updatePeriodFromEntries(ents);
    onDataChanged();
  }

  async function handleDeleteEntries(ids: string[]) {
    const deletedEntries = entries.filter((e) => ids.includes(e.id));
    undoRedo.push({
      label: "Delete Entries",
      undo: async () => { for (const e of deletedEntries) await createTimeEntry({ ...e, timesheetId }); },
      redo: async () => { await deleteTimeEntries(ids); },
    });
    await deleteTimeEntries(ids);
    await load();
    onDataChanged();
  }

  async function handleReorder(orderedIds: string[]) {
    await reorderEntries(orderedIds);
    await load();
  }

  async function handleDuplicateEntry(id: string) {
    const entry = entries.find((e) => e.id === id);
    if (!entry) return;
    await createTimeEntry({
      timesheetId,
      date: entry.date,
      descriptionText: entry.descriptionText,
      hours: entry.hours,
      taskUrl: entry.taskUrl,
    });
    await load();
    onDataChanged();
  }

  async function handleStatusChange(newStatus: TimesheetStatus) {
    await updateTimesheetStatus(timesheetId, newStatus);
    await logActivity(
      `${t.statusChanged} ${newStatus}`,
      `${timesheet?.personName || timesheet?.fileName || "Timesheet"}`,
      "timesheet",
      timesheetId,
    );
    await load();
    onDataChanged();
  }

  return {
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
  };
}
