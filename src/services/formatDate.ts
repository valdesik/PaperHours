/** dd.MM.yyyy */
export function formatDateDot(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${d.getFullYear()}`;
}

/** yyyy-MM-dd */
export function formatDateISO(iso: string): string {
  return new Date(iso).toISOString().split("T")[0];
}

/** For date input value */
export function formatDateForInput(iso: string): string {
  return new Date(iso).toISOString().split("T")[0];
}

/** "Mar 15" short format */
export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString("en", { month: "short", day: "numeric" });
}

/** "Monday, March 15, 2026" long format */
export function formatDateLong(iso: string): string {
  return new Date(iso).toLocaleDateString("en", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
}

/** "2m ago", "3h ago", "1d ago" */
export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
