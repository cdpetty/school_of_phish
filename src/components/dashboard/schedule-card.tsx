"use client";

import { useState } from "react";

type Frequency = "never" | "monthly" | "quarterly" | "annually";

const OPTIONS: { value: Frequency; label: string }[] = [
  { value: "never", label: "Never" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "annually", label: "Annually" },
];

interface ScheduleCardProps {
  memberId: string;
}

export function ScheduleCard({ memberId }: ScheduleCardProps) {
  const [selected, setSelected] = useState<Frequency>("never");
  const [saving, setSaving] = useState(false);

  async function handleSelect(freq: Frequency) {
    setSelected(freq);
    setSaving(true);

    // TODO: save to call_schedules table
    try {
      // Placeholder — will wire up to Supabase
      await new Promise((r) => setTimeout(r, 300));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-card rounded-[28px] shadow-soft p-6 pb-7 flex flex-col">
      <h3
        className="text-lg text-text-primary mb-1.5"
        style={{ fontFamily: "var(--font-serif)" }}
      >
        Regularly Scheduled Practice Phishing Calls
      </h3>
      <p className="text-xs text-text-secondary/60 mb-4">
        How often should we test you?
      </p>

      <div className="flex flex-col gap-2 flex-1 justify-center">
        {OPTIONS.map((opt) => {
          const isSelected = selected === opt.value;
          return (
            <button
              key={opt.value}
              onClick={() => handleSelect(opt.value)}
              disabled={saving}
              className={`w-full rounded-full py-2 px-4 text-sm font-medium transition-all duration-300 ${
                isSelected
                  ? "bg-accent-purple text-white shadow-soft"
                  : "bg-canvas text-text-secondary hover:bg-text-secondary/10"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
