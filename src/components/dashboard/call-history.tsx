"use client";

import type { Call } from "@/components/dashboard/dashboard-shell";

interface CallHistoryProps {
  calls: Call[];
  selectedCallId: string | null;
  onSelectCall: (id: string) => void;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDuration(seconds: number | null): string {
  if (!seconds) return "--:--";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatScenario(type: string): string {
  return type
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function OutcomeBadge({ outcome }: { outcome: Call["outcome"] }) {
  if (outcome === "resisted") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-success-bg text-success-text">
        Successfully avoided
      </span>
    );
  }
  if (outcome === "phished") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-failed-bg text-failed-text">
        Failed the phishing attempt
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-muted-bg text-text-secondary">
      Pending
    </span>
  );
}

export function CallHistory({
  calls,
  selectedCallId,
  onSelectCall,
}: CallHistoryProps) {
  return (
    <div className="bg-card rounded-[28px] shadow-soft p-6 pb-7 flex flex-col overflow-hidden">
      <h3
        className="text-lg text-text-primary mb-4"
        style={{ fontFamily: "var(--font-serif)" }}
      >
        Call History
      </h3>

      <div className="flex-1 overflow-y-auto">
        {calls.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {calls.map((call) => {
              const isSelected = call.id === selectedCallId;
              return (
                <li key={call.id}>
                  <button
                    onClick={() => onSelectCall(call.id)}
                    className={`w-full text-left px-6 py-4 rounded-[16px] transition-colors duration-150 ${
                      isSelected
                        ? "bg-gradient-to-r from-[#F3E8FF] to-[#E8E0F5]"
                        : "hover:bg-canvas"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-text-secondary">
                        {formatDate(call.created_at)}
                      </span>
                      <span className="text-xs text-text-secondary">
                        {formatDuration(call.duration_seconds)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-text-primary mb-2">
                      {formatScenario(call.scenario_type)}
                    </p>
                    <OutcomeBadge outcome={call.outcome} />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex items-center justify-center py-8">
            <p className="text-sm text-text-secondary">No calls yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
