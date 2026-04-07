import { useI18n } from "../../i18n";
import {
  IconLanguage, IconSettings, IconTarget, IconDocument,
  IconTag, IconBell, IconWebhook, IconCloud, IconIntegration, IconBug,
} from "../Icons";

interface Props {
  activeSection: string;
  onSectionChange: (section: string) => void;
}

export default function SettingsSidebarView({ activeSection, onSectionChange }: Props) {
  const t = useI18n();

  const SECTIONS = [
    { id: "language", label: t.language, Icon: IconLanguage },
    { id: "general", label: t.general, Icon: IconSettings },
    { id: "goals", label: t.goals, Icon: IconTarget },
    { id: "defaults", label: t.defaults, Icon: IconDocument },
    { id: "labels", label: t.labels, Icon: IconTag },
    { id: "reminders", label: t.reminders, Icon: IconBell },
    { id: "webhooks", label: "Webhooks", Icon: IconWebhook },
    { id: "sync", label: "Cloud Sync", Icon: IconCloud },
    { id: "integrations", label: "Integrations", Icon: IconIntegration },
    { id: "clients", label: "Clients", Icon: IconDocument },
    { id: "ide", label: "IDE Integration", Icon: IconIntegration },
    { id: "bugs", label: "Bug Tracker", Icon: IconBug },
    { id: "database", label: "Database", Icon: IconCloud },
  ];

  return (
    <div className="settings-sidebar">
      <div className="settings-sb-list">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            className={`settings-sb-item ${activeSection === s.id ? "settings-sb-active" : ""}`}
            onClick={() => onSectionChange(s.id)}
          >
            <s.Icon size={14} />
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
