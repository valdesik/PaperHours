import { useMemo } from "react";
import type { Timesheet, TimeEntry, Project } from "../types/models";

export interface WeekDay {
  label: string;
  hours: number;
  isToday: boolean;
  dateStr: string;
}

export interface LastWeekDay {
  label: string;
  hours: number;
}

export interface ProjectBreakdownItem {
  project: Project;
  hours: number;
}

export interface DashboardStats {
  todayEntries: TimeEntry[];
  todayHours: number;
  weekStart: Date;
  weekEnd: Date;
  weekEntries: TimeEntry[];
  weekHours: number;
  monthEntries: TimeEntry[];
  monthHours: number;
  weeklyGoal: number;
  monthlyGoal: number;
  recentTimesheets: Timesheet[];
  weekDays: WeekDay[];
  maxDayHours: number;
  streak: number;
  projectBreakdown: ProjectBreakdownItem[];
  maxProjectHours: number;
  workDaysThisMonth: number;
  avgPerDay: number;
  lastWeekStart: Date;
  lastWeekEnd: Date;
  lastWeekEntries: TimeEntry[];
  lastWeekHours: number;
  lastWeekDays: LastWeekDay[];
  cmpMaxHours: number;
  weekChange: number;
}

export function useDashboardStats(
  timesheets: Timesheet[],
  projects: Project[],
  allEntries: TimeEntry[],
  entryTsMap: Map<string, Timesheet>,
  _tsHoursMap: Map<string, number>,
): DashboardStats {
  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];

  // Today
  const todayEntries = useMemo(
    () => allEntries.filter((e) => new Date(e.date).toISOString().split("T")[0] === todayStr),
    [allEntries, todayStr],
  );
  const todayHours = todayEntries.reduce((s, e) => s + e.hours, 0);

  // This week (Mon-Sun)
  const weekStart = useMemo(() => {
    const d = new Date(now);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const weekEnd = useMemo(() => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 7);
    return d;
  }, [weekStart]);
  const weekEntries = useMemo(
    () => allEntries.filter((e) => { const d = new Date(e.date); return d >= weekStart && d < weekEnd; }),
    [allEntries, weekStart, weekEnd],
  );
  const weekHours = weekEntries.reduce((s, e) => s + e.hours, 0);

  // This month
  const monthEntries = useMemo(
    () => allEntries.filter((e) => {
      const d = new Date(e.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }),
    [allEntries],
  );
  const monthHours = monthEntries.reduce((s, e) => s + e.hours, 0);

  // Goals
  const weeklyGoal = parseFloat(localStorage.getItem("weeklyGoal") ?? "0");
  const monthlyGoal = parseFloat(localStorage.getItem("monthlyGoal") ?? "0");

  // Week daily breakdown
  const weekDays = useMemo(() => {
    const days: WeekDay[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split("T")[0];
      const dayHours = weekEntries
        .filter((e) => new Date(e.date).toISOString().split("T")[0] === dateStr)
        .reduce((s, e) => s + e.hours, 0);
      days.push({
        label: d.toLocaleDateString("en", { weekday: "short" }),
        hours: dayHours,
        isToday: dateStr === todayStr,
        dateStr,
      });
    }
    return days;
  }, [weekEntries, weekStart, todayStr]);
  const maxDayHours = Math.max(...weekDays.map((d) => d.hours), 1);

  // Last week
  const lastWeekStart = useMemo(() => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() - 7);
    return d;
  }, [weekStart]);
  const lastWeekEnd = weekStart;
  const lastWeekEntries = useMemo(
    () => allEntries.filter((e) => { const d = new Date(e.date); return d >= lastWeekStart && d < lastWeekEnd; }),
    [allEntries, lastWeekStart, lastWeekEnd],
  );
  const lastWeekHours = lastWeekEntries.reduce((s, e) => s + e.hours, 0);

  // Last week daily breakdown
  const lastWeekDays = useMemo(() => {
    const days: LastWeekDay[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(lastWeekStart);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split("T")[0];
      const dayHours = lastWeekEntries
        .filter((e) => new Date(e.date).toISOString().split("T")[0] === dateStr)
        .reduce((s, e) => s + e.hours, 0);
      days.push({
        label: d.toLocaleDateString("en", { weekday: "short" }),
        hours: dayHours,
      });
    }
    return days;
  }, [lastWeekEntries, lastWeekStart]);

  const cmpMaxHours = Math.max(
    ...weekDays.map((d) => d.hours),
    ...lastWeekDays.map((d) => d.hours),
    1,
  );

  const weekChange = lastWeekHours > 0
    ? ((weekHours - lastWeekHours) / lastWeekHours) * 100
    : weekHours > 0 ? 100 : 0;

  // Streak
  const streak = useMemo(() => {
    const dateSet = new Set<string>();
    for (const e of allEntries) {
      dateSet.add(new Date(e.date).toISOString().split("T")[0]);
    }
    let count = 0;
    const d = new Date(now);
    if (!dateSet.has(d.toISOString().split("T")[0])) {
      d.setDate(d.getDate() - 1);
    }
    while (dateSet.has(d.toISOString().split("T")[0])) {
      count++;
      d.setDate(d.getDate() - 1);
    }
    return count;
  }, [allEntries, todayStr]);

  // Project breakdown for this month
  const projectBreakdown = useMemo(() => {
    const map = new Map<string, { project: Project; hours: number }>();
    for (const e of monthEntries) {
      const ts = entryTsMap.get(e.id);
      const proj = ts?.projectId ? projects.find((p) => p.id === ts.projectId) : null;
      if (proj) {
        const existing = map.get(proj.id) || { project: proj, hours: 0 };
        existing.hours += e.hours;
        map.set(proj.id, existing);
      }
    }
    return [...map.values()].sort((a, b) => b.hours - a.hours);
  }, [monthEntries, entryTsMap, projects]);

  const maxProjectHours = Math.max(...projectBreakdown.map((p) => p.hours), 1);

  // Recent timesheets (last 5 updated)
  const recentTimesheets = useMemo(
    () => [...timesheets].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
    [timesheets],
  );

  // Avg hours per work day this month
  const workDaysThisMonth = useMemo(() => {
    const daysSet = new Set<string>();
    for (const e of monthEntries) daysSet.add(new Date(e.date).toISOString().split("T")[0]);
    return daysSet.size;
  }, [monthEntries]);
  const avgPerDay = workDaysThisMonth > 0 ? monthHours / workDaysThisMonth : 0;

  return {
    todayEntries,
    todayHours,
    weekStart,
    weekEnd,
    weekEntries,
    weekHours,
    monthEntries,
    monthHours,
    weeklyGoal,
    monthlyGoal,
    recentTimesheets,
    weekDays,
    maxDayHours,
    streak,
    projectBreakdown,
    maxProjectHours,
    workDaysThisMonth,
    avgPerDay,
    lastWeekStart,
    lastWeekEnd,
    lastWeekEntries,
    lastWeekHours,
    lastWeekDays,
    cmpMaxHours,
    weekChange,
  };
}
