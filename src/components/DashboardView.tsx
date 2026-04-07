import { useState, useEffect, useCallback } from "react";
import type { Timesheet, TimeEntry, Project } from "../types/models";
import { getCurrencySymbol } from "../types/models";
import {
  getAllTimesheets,
  getAllProjects,
  getAllEntries,
} from "../services/database";
import { formatHours } from "../services/formatHours";
import { formatDateShort } from "../services/formatDate";
import AgendaPanel from "./AgendaPanel";
import BurndownChart from "./BurndownChart";
import DailyNotesPanel from "./DailyNotesPanel";
import HeatmapView from "./HeatmapView";
import { useI18n } from "../i18n";
import { useDashboardStats } from "../hooks/useDashboardStats";

interface Props {
  onSelectTimesheet: (id: string) => void;
}

export default function DashboardView({ onSelectTimesheet }: Props) {
  const t = useI18n();
  const [timesheets, setTimesheets] = useState<Timesheet[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [allEntries, setAllEntries] = useState<TimeEntry[]>([]);
  const [entryTsMap, setEntryTsMap] = useState<Map<string, Timesheet>>(new Map());
  const [tsHoursMap, setTsHoursMap] = useState<Map<string, number>>(new Map());

  const load = useCallback(async () => {
    const [ts, projs, allEnts] = await Promise.all([getAllTimesheets(), getAllProjects(), getAllEntries()]);
    setTimesheets(ts);
    setProjects(projs);
    const entries: TimeEntry[] = [];
    const map = new Map<string, Timesheet>();
    const hoursMap = new Map<string, number>();
    for (const t of ts) {
      const tsEnts = allEnts.filter(e => e.timesheetId === t.id);
      hoursMap.set(t.id, tsEnts.reduce((s, e) => s + e.hours, 0));
      for (const e of tsEnts) {
        map.set(e.id, t);
        entries.push(e);
      }
    }
    setAllEntries(entries);
    setEntryTsMap(map);
    setTsHoursMap(hoursMap);
  }, []);

  useEffect(() => { load(); }, [load]);

  const stats = useDashboardStats(timesheets, projects, allEntries, entryTsMap, tsHoursMap);

  const {
    todayEntries,
    todayHours,
    weekStart,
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
    avgPerDay,
    lastWeekDays,
    lastWeekHours,
    cmpMaxHours,
    weekChange,
  } = stats;

  const now = new Date();


  function pct(value: number, goal: number) {
    return goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  }

  return (
    <div className="dash">
      {/* Greeting */}
      <div className="dash-greeting">
        <div>
          <h2 className="dash-greeting-title">
            {now.getHours() < 12 ? t.goodMorning : now.getHours() < 18 ? t.goodAfternoon : t.goodEvening}
          </h2>
          <p className="dash-greeting-date">
            {now.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
          </p>
        </div>
        {streak > 0 && (
          <div className="dash-streak">
            <span className="dash-streak-num">{streak}</span>
            <span className="dash-streak-label">{t.dayStreak}</span>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="dash-cards">
        <div className="dash-card dash-card-blue">
          <div className="dash-card-top">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.5"/><path d="M10 5.5V10.5L13 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span className="dash-card-label">{t.today}</span>
          </div>
          <div className="dash-card-value">{formatHours(todayHours)}h</div>
          <div className="dash-card-sub">{todayEntries.length} {todayEntries.length === 1 ? t.entry : t.entries}</div>
        </div>
        <div className="dash-card dash-card-green">
          <div className="dash-card-top">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="2" y="4" width="16" height="13" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M6 8h8M6 11h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
            <span className="dash-card-label">{t.thisWeek}</span>
          </div>
          <div className="dash-card-value">{formatHours(weekHours)}h</div>
          {weeklyGoal > 0 && (
            <div className="dash-card-progress">
              <div className="dash-card-bar">
                <div className="dash-card-bar-fill" style={{ width: `${pct(weekHours, weeklyGoal)}%` }} />
              </div>
              <span className="dash-card-pct">{Math.round(pct(weekHours, weeklyGoal))}%</span>
            </div>
          )}
          {weeklyGoal === 0 && <div className="dash-card-sub">{weekEntries.length} {t.entries}</div>}
        </div>
        <div className="dash-card dash-card-orange">
          <div className="dash-card-top">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="3" y="3" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M3 7h14M7 3v4M13 3v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
            <span className="dash-card-label">{t.thisMonth}</span>
          </div>
          <div className="dash-card-value">{formatHours(monthHours)}h</div>
          {monthlyGoal > 0 ? (
            <div className="dash-card-progress">
              <div className="dash-card-bar">
                <div className="dash-card-bar-fill" style={{ width: `${pct(monthHours, monthlyGoal)}%` }} />
              </div>
              <span className="dash-card-pct">{Math.round(pct(monthHours, monthlyGoal))}%</span>
            </div>
          ) : (
            <div className="dash-card-sub">avg {formatHours(avgPerDay)}h/day</div>
          )}
        </div>
        <div className="dash-card dash-card-purple">
          <div className="dash-card-top">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M4 16V6l6-3 6 3v10l-6 3-6-3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M4 6l6 3 6-3M10 9v10" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg>
            <span className="dash-card-label">{t.projects}</span>
          </div>
          <div className="dash-card-value">{projects.length}</div>
          <div className="dash-card-sub">{timesheets.length} {t.timesheets}</div>
        </div>
      </div>

      {/* Burndown charts */}
      {(weeklyGoal > 0 || monthlyGoal > 0) && (
        <div style={{ display: "flex", gap: 16, marginBottom: 20 }}>
          {weeklyGoal > 0 && (
            <div style={{ flex: 1 }}>
              <BurndownChart
                entries={weekEntries}
                goal={weeklyGoal}
                label={t.thisWeek}
                daysInPeriod={7}
                periodStart={weekStart}
              />
            </div>
          )}
          {monthlyGoal > 0 && (
            <div style={{ flex: 1 }}>
              <BurndownChart
                entries={monthEntries}
                goal={monthlyGoal}
                label={t.thisMonth}
                daysInPeriod={new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()}
                periodStart={new Date(now.getFullYear(), now.getMonth(), 1)}
              />
            </div>
          )}
        </div>
      )}

      {/* Two column layout */}
      <div className="dash-grid">
        {/* Left: Week chart + Project breakdown */}
        <div className="dash-col">
          <div className="dash-panel">
            <h4 className="dash-panel-title">{t.thisWeek}</h4>
            <div className="dash-week-chart">
              {weekDays.map((d, i) => (
                <div key={i} className="dash-bar-col">
                  <div className="dash-bar-track">
                    <div
                      className={`dash-bar-fill ${d.isToday ? "dash-bar-today" : ""}`}
                      style={{ height: `${Math.max((d.hours / maxDayHours) * 100, d.hours > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                  <span className={`dash-bar-val ${d.hours > 0 ? "" : "dash-bar-zero"}`}>
                    {d.hours > 0 ? formatHours(d.hours) : "-"}
                  </span>
                  <span className={`dash-bar-label ${d.isToday ? "dash-bar-label-today" : ""}`}>
                    {d.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Comparison */}
          <div className="dash-panel">
            <h4 className="dash-panel-title">{t.thisWeekVsLastWeek}</h4>
            <div className="week-cmp-chart">
              {weekDays.map((d, i) => (
                <div key={i} className="week-cmp-col">
                  <div className="week-cmp-bars">
                    <div className="week-cmp-track">
                      <div
                        className="week-cmp-fill week-cmp-fill--current"
                        style={{ height: `${Math.max((d.hours / cmpMaxHours) * 100, d.hours > 0 ? 6 : 0)}%` }}
                        title={`${d.label} ${t.thisWeek}: ${formatHours(d.hours)}h`}
                      />
                    </div>
                    <div className="week-cmp-track">
                      <div
                        className="week-cmp-fill week-cmp-fill--last"
                        style={{ height: `${Math.max((lastWeekDays[i].hours / cmpMaxHours) * 100, lastWeekDays[i].hours > 0 ? 6 : 0)}%` }}
                        title={`${d.label} last week: ${formatHours(lastWeekDays[i].hours)}h`}
                      />
                    </div>
                  </div>
                  <span className="week-cmp-label">{d.label}</span>
                </div>
              ))}
            </div>
            <div className="week-cmp-legend">
              <span className="week-cmp-legend-item">
                <span className="week-cmp-dot week-cmp-dot--current" />
                {t.thisWeek}
              </span>
              <span className="week-cmp-legend-item">
                <span className="week-cmp-dot week-cmp-dot--last" />
                {t.lastWeek}
              </span>
            </div>
            <div className="week-cmp-summary">
              <span>{t.thisWeek}: {formatHours(weekHours)}h</span>
              <span className="week-cmp-sep">|</span>
              <span>{t.lastWeek}: {formatHours(lastWeekHours)}h</span>
              <span className="week-cmp-sep">|</span>
              <span className={`week-cmp-change ${weekChange > 0 ? "week-cmp-change--up" : weekChange < 0 ? "week-cmp-change--down" : ""}`}>
                {t.change}: {weekChange > 0 ? "+" : ""}{Math.round(weekChange)}%
              </span>
            </div>
          </div>

          {projectBreakdown.length > 0 && (
            <div className="dash-panel">
              <h4 className="dash-panel-title">{t.projectsThisMonth}</h4>
              <div className="dash-projects">
                {projectBreakdown.map(({ project, hours }) => (
                  <div key={project.id} className="dash-proj-row">
                    <span className="dash-proj-dot" style={{ background: project.colorHex }} />
                    <span className="dash-proj-name">{project.name}</span>
                    <span className="dash-proj-hours">{formatHours(hours)}h</span>
                    {project.hourlyRate > 0 && (
                      <span className="dash-proj-earn">
                        {getCurrencySymbol(project.currency || "USD")}{(hours * project.hourlyRate).toFixed(0)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <div className="dash-proj-bars">
                {projectBreakdown.map(({ project, hours }) => (
                  <div key={project.id} className="dash-proj-bar-row">
                    <div className="dash-proj-bar-track">
                      <div
                        className="dash-proj-bar-fill"
                        style={{ width: `${(hours / maxProjectHours) * 100}%`, background: project.colorHex }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Today's activity + Recent timesheets */}
        <div className="dash-col">
          <div className="dash-panel">
            <h4 className="dash-panel-title">
              {t.todaysActivity}
              {todayEntries.length > 0 && (
                <span className="dash-panel-badge">{todayEntries.length}</span>
              )}
            </h4>
            {todayEntries.length === 0 ? (
              <div className="dash-empty">{t.noEntriesToday}</div>
            ) : (
              <div className="dash-entry-list">
                {todayEntries.map((e) => {
                  const ts = entryTsMap.get(e.id);
                  const proj = ts?.projectId ? projects.find((p) => p.id === ts.projectId) : null;
                  return (
                    <div
                      key={e.id}
                      className="dash-entry"
                      onClick={() => ts && onSelectTimesheet(ts.id)}
                    >
                      <div className="dash-entry-left">
                        {proj && <span className="project-dot" style={{ background: proj.colorHex }} />}
                        <span className="dash-entry-desc">{e.descriptionText || t.noDescription}</span>
                      </div>
                      <span className="dash-entry-hours">{formatHours(e.hours)}h</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="dash-panel">
            <h4 className="dash-panel-title">{t.recentTimesheets}</h4>
            {recentTimesheets.length === 0 ? (
              <div className="dash-empty">{t.noTimesheetsYet}</div>
            ) : (
              <div className="dash-ts-list">
                {recentTimesheets.map((ts) => {
                  const proj = projects.find((p) => p.id === ts.projectId);
                  const hours = tsHoursMap.get(ts.id) ?? 0;
                  return (
                    <div
                      key={ts.id}
                      className="dash-ts-row"
                      onClick={() => onSelectTimesheet(ts.id)}
                    >
                      <div className="dash-ts-left">
                        {proj && <span className="project-dot" style={{ background: proj.colorHex }} />}
                        <div className="dash-ts-info">
                          <span className="dash-ts-name">{ts.personName || ts.fileName || t.untitled}</span>
                          <span className="dash-ts-meta">{formatDateShort(ts.updatedAt)} &middot; {formatHours(hours)}h</span>
                        </div>
                      </div>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="dash-ts-arrow">
                        <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <AgendaPanel />
        </div>
      </div>

      {/* Daily Notes */}
      <div className="dash-panel" style={{ marginTop: 20 }}>
        <h4 className="dash-panel-title">Daily Notes</h4>
        <DailyNotesPanel />
      </div>

      {/* Year Heatmap */}
      <div style={{ marginTop: 20 }}>
        <HeatmapView year={now.getFullYear()} />
      </div>
    </div>
  );
}
