interface IconProps {
  size?: number;
  className?: string;
}

const defaults = { size: 14, className: "" };

function Svg({ size = 14, className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

export function IconHome(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M2 8.5l6-5.5 6 5.5" />
      <path d="M3 7.5V13a1 1 0 001 1h3v-3h2v3h3a1 1 0 001-1V7.5" />
    </Svg>
  );
}

export function IconDocument(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M4 2h8a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z" />
      <path d="M6 5h4M6 8h4M6 11h2" />
    </Svg>
  );
}

export function IconChart(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M3 13V8M7 13V5M11 13V3" />
    </Svg>
  );
}

export function IconCalendar(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <rect x="2" y="3" width="12" height="11" rx="1.5" />
      <path d="M2 6.5h12M5.5 3V1.5M10.5 3V1.5" />
    </Svg>
  );
}

export function IconReport(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M4 2h5l4 4v7a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z" />
      <path d="M9 2v4h4" />
      <path d="M6 9h4M6 11.5h2" />
    </Svg>
  );
}

export function IconSettings(p: IconProps) {
  return (
    <svg
      width={p.size ?? 16}
      height={p.size ?? 16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={p.className}
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  );
}

export function IconSidebar(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <rect x="1" y="2" width="14" height="12" rx="2" fill="none" />
      <line x1="5.5" y1="2" x2="5.5" y2="14" />
    </Svg>
  );
}

export function IconSearch(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </Svg>
  );
}

export function IconPlus(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M8 3v10M3 8h10" />
    </Svg>
  );
}

export function IconClock(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 4v4.5l3 2" />
    </Svg>
  );
}

export function IconTag(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M3 8l5-5h4a1 1 0 011 1v4l-5 5z" />
      <circle cx="9.5" cy="5.5" r="0.5" fill="currentColor" />
    </Svg>
  );
}

export function IconBell(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M8 1.5v1M3 8a5 5 0 0110 0v2l1.5 2H1.5L3 10V8z" />
      <path d="M6 13a2 2 0 004 0" />
    </Svg>
  );
}

export function IconWebhook(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M3 8a5 5 0 015-5M3 8a5 5 0 005 5M3 8H1M13 8a5 5 0 00-5-5M13 8a5 5 0 01-5 5M13 8h2M8 3V1M8 13v2" />
    </Svg>
  );
}

export function IconCloud(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M4 12a4 4 0 01-.5-7.97A5 5 0 0113.5 5.5a3.5 3.5 0 01.5 6.95" />
    </Svg>
  );
}

export function IconIntegration(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M8 2v4M4 6h8l1 2v4a1 1 0 01-1 1H4a1 1 0 01-1-1V8l1-2" />
    </Svg>
  );
}

export function IconBug(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M5 3l1 2M11 3l-1 2M4 8h8M4.5 11l-2 2M11.5 11l2 2" />
      <rect x="5" y="5" width="6" height="8" rx="3" />
    </Svg>
  );
}

export function IconLanguage(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M2 4h12M5 2v2M4 8c1-3 4-4 8-4M4 8c1 3 3 5 5 6M9 8c-1 3-3 5-5 6M8 8h6" />
    </Svg>
  );
}

export function IconTarget(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M2 13l4-5 3 3 5-7" />
    </Svg>
  );
}

export function IconExport(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M8 3v8M4 8l4 4 4-4M3 14h10" />
    </Svg>
  );
}

export function IconImport(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M8 11V3M4 6l4-4 4 4M3 14h10" />
    </Svg>
  );
}

export function IconTrash(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M3 5h10M5 5V3h6v2M6 7v5M10 7v5" />
    </Svg>
  );
}

export function IconEdit(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M11 2l3 3-8 8H3v-3l8-8z" />
    </Svg>
  );
}

export function IconLink(p: IconProps) {
  return (
    <Svg {...defaults} {...p}>
      <path d="M6.5 9.5l3-3M5 11a2.83 2.83 0 010-4l2-2a2.83 2.83 0 014 0M7 5a2.83 2.83 0 014 0l2 2a2.83 2.83 0 010 4" />
    </Svg>
  );
}

export function IconDrag(p: IconProps) {
  return (
    <svg width={p.size ?? 12} height={p.size ?? 12} viewBox="0 0 12 12" fill="currentColor" opacity="0.3" className={p.className}>
      <circle cx="4" cy="2.5" r="1" /><circle cx="8" cy="2.5" r="1" />
      <circle cx="4" cy="6" r="1" /><circle cx="8" cy="6" r="1" />
      <circle cx="4" cy="9.5" r="1" /><circle cx="8" cy="9.5" r="1" />
    </svg>
  );
}

export function IconChevronDown(p: IconProps) {
  return (
    <svg width={p.size ?? 10} height={p.size ?? 10} viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={p.className}>
      <path d="M2.5 4L5 6.5L7.5 4" />
    </svg>
  );
}

// ---- Brand Icons (filled, no stroke) ----

export function IconLinear(p: IconProps) {
  const s = p.size ?? 16;
  return (
    <svg width={s} height={s} viewBox="0 0 16 16" fill="none" className={p.className}>
      <path d="M1.3 9.4a7 7 0 005.3 5.3l6-6A7 7 0 001.3 9.4z" fill="#5E6AD2" />
      <path d="M14.4 7.9a7 7 0 00-1.8-3.5 7 7 0 00-3.5-1.8l-7 7a7 7 0 005.3 5.3l7-7z" fill="#5E6AD2" opacity="0.7" />
      <path d="M14.7 6.6A7 7 0 009.4 1.3l-5.3 5.3z" fill="#5E6AD2" opacity="0.4" />
    </svg>
  );
}

export function IconGitHub(p: IconProps) {
  const s = p.size ?? 16;
  return (
    <svg width={s} height={s} viewBox="0 0 16 16" fill="currentColor" className={p.className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function IconJira(p: IconProps) {
  const s = p.size ?? 16;
  return (
    <svg width={s} height={s} viewBox="0 0 16 16" fill="none" className={p.className}>
      <path d="M15.1 7.5L8.6 1 8 .4 2.6 5.8l-.7.7a.5.5 0 000 .7L5.2 10.5 8 7.7l2.8 2.8 3.3-3.3a.5.5 0 00.7 0 .5.5 0 000-.7z" fill="#2684FF" />
      <path d="M8 5.3a2.7 2.7 0 010-3.8L2.6 6.9l2.8 2.8L8 7.3V5.3z" fill="url(#jira-a)" />
      <path d="M10.5 7.5L8 10v2a2.7 2.7 0 010 3.8l5.4-5.4-2.9-2.9z" fill="url(#jira-b)" />
      <defs>
        <linearGradient id="jira-a" x1="7.3" y1="3.7" x2="4" y2="7.1">
          <stop stopColor="#0052CC" /><stop offset="1" stopColor="#2684FF" />
        </linearGradient>
        <linearGradient id="jira-b" x1="8.7" y1="12.3" x2="12" y2="8.9">
          <stop stopColor="#0052CC" /><stop offset="1" stopColor="#2684FF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function IconNotion(p: IconProps) {
  const s = p.size ?? 16;
  return (
    <svg width={s} height={s} viewBox="0 0 16 16" fill="currentColor" className={p.className}>
      <path d="M2.8 1.4c.5.4.7.4 1.3.4h7.3c.8 0 1-.1 1-.7 0-.5-.2-.5-.8-.5H5c-.4 0-.6.1-.8.3L2.8 2v-.6zm1 1.4c-.5-.4-.6-.5-.6-1V14c0 .6.3.9.5.9.3 0 .5-.1 1-.7l3.3-4c.2-.2.3-.2.5-.2h3.3c.5 0 .6-.1.7-.5l1-4.8c.1-.4 0-.7-.5-.7H5.5c-.5 0-.7 0-1.1.3l-.6.5z" fillRule="evenodd" />
    </svg>
  );
}

export function IconSlack(p: IconProps) {
  const s = p.size ?? 16;
  return (
    <svg width={s} height={s} viewBox="0 0 16 16" fill="none" className={p.className}>
      <path d="M3.4 10.1a1.7 1.7 0 11-1.7-1.7h1.7v1.7zm.8 0a1.7 1.7 0 113.4 0v4.2a1.7 1.7 0 11-3.4 0v-4.2z" fill="#E01E5A" />
      <path d="M5.9 3.4a1.7 1.7 0 111.7-1.7v1.7H5.9zm0 .9a1.7 1.7 0 110 3.4H1.7a1.7 1.7 0 110-3.4h4.2z" fill="#36C5F0" />
      <path d="M12.6 5.9a1.7 1.7 0 111.7 1.7h-1.7V5.9zm-.9 0a1.7 1.7 0 11-3.4 0V1.7a1.7 1.7 0 113.4 0v4.2z" fill="#2EB67D" />
      <path d="M10.1 12.6a1.7 1.7 0 11-1.7 1.7v-1.7h1.7zm0-.9a1.7 1.7 0 110-3.4h4.2a1.7 1.7 0 110 3.4h-4.2z" fill="#ECB22E" />
    </svg>
  );
}

export function IconTelegram(p: IconProps) {
  const s = p.size ?? 16;
  return (
    <svg width={s} height={s} viewBox="0 0 16 16" fill="none" className={p.className}>
      <circle cx="8" cy="8" r="7.5" fill="#2AABEE" />
      <path d="M3.6 7.8l7.8-3c.4-.1.7.1.6.5l-1.3 6.2c-.1.4-.4.5-.7.3l-2-1.5-1 .9c-.1.1-.2.2-.4.1l.1-2 4-3.6c.2-.1 0-.2-.2-.1L5.2 9l-2-.6c-.4-.1-.4-.4 0-.6z" fill="white" />
    </svg>
  );
}

