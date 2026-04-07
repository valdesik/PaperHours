import { useEffect, useRef } from "react";
import { getAllTimesheets, getTimesheetEntries } from "../services/database";

export interface ReminderSettings {
  enabled: boolean;
  hour: number;        // 0-23 in selected timezone
  minute: number;      // 0-59
  timezone: string;    // IANA timezone, e.g. "Europe/Oslo"
  days: number[];      // 0=Sun, 1=Mon, ..., 6=Sat
}

export function getDefaultReminderSettings(): ReminderSettings {
  return {
    enabled: false,
    hour: 15,
    minute: 30,
    timezone: "Europe/Oslo",
    days: [1, 2, 3, 4, 5], // Mon-Fri
  };
}

export function loadReminderSettings(): ReminderSettings {
  try {
    const stored = localStorage.getItem("reminderSettings");
    if (stored) return { ...getDefaultReminderSettings(), ...JSON.parse(stored) };
  } catch {}
  // Legacy fallback
  if (localStorage.getItem("remindersEnabled") === "true") {
    return {
      ...getDefaultReminderSettings(),
      enabled: true,
      hour: parseInt(localStorage.getItem("reminderHour") ?? "17", 10),
    };
  }
  return getDefaultReminderSettings();
}

export function saveReminderSettings(settings: ReminderSettings) {
  localStorage.setItem("reminderSettings", JSON.stringify(settings));
  // Also keep legacy key for compat
  localStorage.setItem("remindersEnabled", String(settings.enabled));
  localStorage.setItem("reminderHour", String(settings.hour));
}

/** Common IANA timezones */
export const TIMEZONES = [
  "Europe/Oslo",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Kyiv",
  "Europe/Warsaw",
  "Europe/Stockholm",
  "Europe/Helsinki",
  "Europe/Zurich",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Asia/Kolkata",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

export function useReminder() {
  const lastCheck = useRef<string>("");

  useEffect(() => {
    const settings = loadReminderSettings();
    if (!settings.enabled) return;

    const interval = setInterval(async () => {
      // Get current time in the configured timezone
      const nowInTz = new Date(
        new Date().toLocaleString("en-US", { timeZone: settings.timezone })
      );
      const todayKey = nowInTz.toISOString().split("T")[0];
      const currentHour = nowInTz.getHours();
      const currentMinute = nowInTz.getMinutes();
      const currentDay = nowInTz.getDay();

      // Check if this is a work day
      if (!settings.days.includes(currentDay)) return;

      // Check if it's time for reminder
      if (currentHour < settings.hour) return;
      if (currentHour === settings.hour && currentMinute < settings.minute) return;

      // Only trigger once per day
      if (lastCheck.current === todayKey) return;

      // Check if user has entries today
      const timesheets = await getAllTimesheets();
      let todayHours = 0;
      for (const ts of timesheets) {
        const entries = await getTimesheetEntries(ts.id);
        for (const e of entries) {
          if (new Date(e.date).toISOString().split("T")[0] === todayKey) {
            todayHours += e.hours;
          }
        }
      }

      lastCheck.current = todayKey;

      if (todayHours === 0) {
        if (Notification.permission === "granted") {
          new Notification("PaperHours Reminder", {
            body: "You haven't logged any hours today. Don't forget to fill your timesheet!",
          });
        } else if (Notification.permission !== "denied") {
          const perm = await Notification.requestPermission();
          if (perm === "granted") {
            new Notification("PaperHours Reminder", {
              body: "You haven't logged any hours today. Don't forget to fill your timesheet!",
            });
          }
        }
      }
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, []);
}
