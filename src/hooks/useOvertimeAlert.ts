import { useEffect, useRef } from "react";
import { getAllTimesheets, getTimesheetEntries } from "../services/database";
import { loadReminderSettings } from "./useReminder";

const DAILY_LIMIT = 8;
const WEEKLY_LIMIT = 40;

export function useOvertimeAlert(enabled: boolean = true) {
  const lastAlert = useRef<string>("");

  useEffect(() => {
    if (!enabled) return;

    const check = async () => {
      const settings = loadReminderSettings();

      // Get current time in configured timezone
      const nowInTz = new Date(
        new Date().toLocaleString("en-US", { timeZone: settings.timezone })
      );
      const currentDay = nowInTz.getDay();
      const currentHour = nowInTz.getHours();

      // Only check on work days
      if (!settings.days.includes(currentDay)) return;

      // Only check during work hours (8:00 - 18:00 in configured timezone)
      if (currentHour < 8 || currentHour > 18) return;

      const todayKey = nowInTz.toISOString().split("T")[0];
      if (lastAlert.current === todayKey) return;

      const timesheets = await getAllTimesheets();
      let todayHours = 0;
      let weekHours = 0;

      const monday = new Date(nowInTz);
      monday.setDate(nowInTz.getDate() - ((nowInTz.getDay() + 6) % 7));
      monday.setHours(0, 0, 0, 0);

      for (const ts of timesheets) {
        const entries = await getTimesheetEntries(ts.id);
        for (const e of entries) {
          const d = new Date(e.date);
          const dateStr = d.toISOString().split("T")[0];
          if (dateStr === todayKey) todayHours += e.hours;
          if (d >= monday && d <= nowInTz) weekHours += e.hours;
        }
      }

      if (todayHours >= DAILY_LIMIT) {
        lastAlert.current = todayKey;
        if (Notification.permission === "granted") {
          new Notification("Overtime Alert", {
            body: `You've logged ${todayHours.toFixed(1)}h today (limit: ${DAILY_LIMIT}h). Time to rest!`,
          });
        }
      }

      if (weekHours >= WEEKLY_LIMIT && lastAlert.current !== todayKey) {
        lastAlert.current = todayKey;
        if (Notification.permission === "granted") {
          new Notification("Weekly Overtime", {
            body: `You've logged ${weekHours.toFixed(1)}h this week (limit: ${WEEKLY_LIMIT}h).`,
          });
        }
      }
    };

    const interval = setInterval(check, 5 * 60 * 1000);
    check();

    return () => clearInterval(interval);
  }, [enabled]);
}
