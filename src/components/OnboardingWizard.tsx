import { useState } from "react";
import { createPortal } from "react-dom";

interface Props {
  onComplete: () => void;
}

const steps = [
  {
    title: "Welcome to PaperHours",
    desc: "Professional timesheet management with PDF export, invoicing, and more.",
    icon: "\u23F1",
  },
  {
    title: "Create Timesheets",
    desc: "Organize your work by projects. Track time with the built-in timer or add entries manually.",
    icon: "\uD83D\uDCC4",
  },
  {
    title: "Generate PDFs & Invoices",
    desc: "Export professional timesheets as PDF. Set hourly rates on projects to auto-generate invoices.",
    icon: "\uD83D\uDCCE",
  },
  {
    title: "Stay Organized",
    desc: "Use the Dashboard, Calendar, and Statistics to visualize your work. Set weekly and monthly goals.",
    icon: "\uD83D\uDCCA",
  },
  {
    title: "You're Ready!",
    desc: "Press Cmd+K for the command palette, ? for shortcuts. Start by creating your first timesheet.",
    icon: "\uD83D\uDE80",
  },
];

export default function OnboardingWizard({ onComplete }: Props) {
  const [step, setStep] = useState(0);
  const current = steps[step];
  const isLast = step === steps.length - 1;

  function handleNext() {
    if (isLast) {
      localStorage.setItem("onboardingDone", "true");
      onComplete();
    } else {
      setStep((s) => s + 1);
    }
  }

  function handleSkip() {
    localStorage.setItem("onboardingDone", "true");
    onComplete();
  }

  return createPortal(
    <div className="onboarding-overlay">
      <div className="onboarding-card">
        <div className="onboarding-icon">{current.icon}</div>
        <h2 className="onboarding-title">{current.title}</h2>
        <p className="onboarding-desc">{current.desc}</p>

        <div className="onboarding-dots">
          {steps.map((_, i) => (
            <div key={i} className={`onboarding-dot ${i === step ? "active" : ""}`} />
          ))}
        </div>

        <div className="onboarding-actions">
          {!isLast && (
            <button className="btn" onClick={handleSkip}>Skip</button>
          )}
          <button className="btn btn-primary" onClick={handleNext}>
            {isLast ? "Get Started" : "Next"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
