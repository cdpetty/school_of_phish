"use client";

import { useState } from "react";
import type { Call } from "@/components/dashboard/dashboard-shell";

interface CallHistoryProps {
  calls: Call[];
  selectedCallId: string | null;
  onSelectCall: (id: string) => void;
  selectedMemberId: string;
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
      <span className="inline-flex items-center px-xs py-0.5 rounded-full text-xs font-medium bg-success-bg text-success-text">
        Successfully avoided
      </span>
    );
  }
  if (outcome === "phished") {
    return (
      <span className="inline-flex items-center px-xs py-0.5 rounded-full text-xs font-medium bg-failed-bg text-failed-text">
        Failed the phishing attempt
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-xs py-0.5 rounded-full text-xs font-medium bg-muted-bg text-text-secondary">
      Pending
    </span>
  );
}

export function CallHistory({
  calls,
  selectedCallId,
  onSelectCall,
  selectedMemberId,
}: CallHistoryProps) {
  const [triggering, setTriggering] = useState(false);

  async function handleCallNow() {
    setTriggering(true);
    try {
      await fetch("/api/retell/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ family_member_id: selectedMemberId }),
      });
    } catch {
      // Silently handle - the call status will update via realtime
    } finally {
      setTriggering(false);
    }
  }

  return (
    <div className="bg-card rounded-[28px] shadow-soft p-lg flex flex-col">
      <h3 className="font-serif text-lg text-text-primary mb-md">
        Call History
      </h3>

      {/* Call list */}
      <div className="flex-1 overflow-y-auto -mx-sm">
        {calls.length > 0 ? (
          <ul className="flex flex-col gap-xs px-sm">
            {calls.map((call) => {
              const isSelected = call.id === selectedCallId;
              return (
                <li key={call.id}>
                  <button
                    onClick={() => onSelectCall(call.id)}
                    className={`w-full text-left px-md py-sm rounded-[16px] transition-colors duration-150 ${
                      isSelected
                        ? "bg-gradient-to-r from-[#F3E8FF] to-[#E8E0F5]"
                        : "hover:bg-canvas"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-xs">
                      <span className="text-xs text-text-secondary">
                        {formatDate(call.created_at)}
                      </span>
                      <span className="text-xs text-text-secondary">
                        {formatDuration(call.duration_seconds)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-text-primary mb-xs">
                      {formatScenario(call.scenario_type)}
                    </p>
                    <OutcomeBadge outcome={call.outcome} />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex items-center justify-center py-lg">
            <p className="text-sm text-text-secondary">No calls yet</p>
          </div>
        )}
      </div>

      {/* Call Now button */}
      <div className="mt-md pt-md border-t border-text-secondary/10">
        <button
          onClick={handleCallNow}
          disabled={triggering}
          className="w-full bg-text-primary text-text-on-dark rounded-full py-sm px-md text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {triggering ? "Initiating..." : "Call Now"}
        </button>
      </div>
    </div>
  );
}
