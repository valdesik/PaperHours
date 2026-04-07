import type { Timesheet, TimeEntry } from "../types/models";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile, writeFile } from "@tauri-apps/plugin-fs";
import { formatHours } from "../services/formatHours";
import * as XLSX from "xlsx";

export function useExport(timesheet: Timesheet | null, entries: TimeEntry[]) {
  async function handleExportCSV() {
    if (!timesheet || entries.length === 0) return;
    const sorted = [...entries].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    const header = "Date\tDescription\tHours\tTask URL";
    const rows = sorted.map((e) => {
      const d = new Date(e.date);
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dateStr = `${dd}.${mm}.${d.getFullYear()}`;
      return `${dateStr}\t${e.descriptionText}\t${formatHours(e.hours)}\t${e.taskUrl ?? ""}`;
    });
    const csv = [header, ...rows].join("\n");
    const name = (timesheet.fileName || "timesheet").replace(/[^a-zA-Z0-9._\- ]/g, "");
    const path = await save({
      defaultPath: `${name}.csv`,
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (path) await writeTextFile(path, csv);
  }

  async function handleExportExcel() {
    if (!timesheet || entries.length === 0) return;
    const sorted = [...entries].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    const data = sorted.map((e) => {
      const d = new Date(e.date);
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      return {
        Date: `${dd}.${mm}.${d.getFullYear()}`,
        Description: e.descriptionText,
        Hours: e.hours,
        "Task URL": e.taskUrl ?? "",
      };
    });
    const ws = XLSX.utils.json_to_sheet(data);
    ws["!cols"] = [{ wch: 12 }, { wch: 40 }, { wch: 8 }, { wch: 30 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Timesheet");
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const name = (timesheet.fileName || "timesheet").replace(/[^a-zA-Z0-9._\- ]/g, "");
    const path = await save({
      defaultPath: `${name}.xlsx`,
      filters: [{ name: "Excel", extensions: ["xlsx"] }],
    });
    if (path) await writeFile(path, new Uint8Array(buf));
  }

  return { handleExportCSV, handleExportExcel };
}
