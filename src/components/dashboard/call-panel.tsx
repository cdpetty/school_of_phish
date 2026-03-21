"use client";

import { BreathingOrb } from "@/components/breathing-orb";
import { LiveTranscript } from "@/components/dashboard/live-transcript";
import { AudioControls } from "@/components/dashboard/audio-controls";
import type { Call, FamilyMember } from "@/components/dashboard/dashboard-shell";

interface CallPanelProps {
  selectedCall: Call | null;
  selectedMember: FamilyMember | null;
}

function formatDuration(seconds: number | null): string {
  if (!seconds) return "--:--";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function OutcomeBadge({ outcome }: { outcome: Call["outcome"] }) {
  if (outcome === "resisted") {
    return (
      <span className="inline-flex items-center px-sm py-xs rounded-full text-xs font-medium bg-success-bg text-success-text">
        Successfully avoided
      </span>
    );
  }
  if (outcome === "phished") {
    return (
      <span className="inline-flex items-center px-sm py-xs rounded-full text-xs font-medium bg-failed-bg text-failed-text">
        Failed the phishing attempt
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-sm py-xs rounded-full text-xs font-medium bg-muted-bg text-text-secondary">
      In progress
    </span>
  );
}

// Ready state - no call selected
function ReadyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-lg">
      <BreathingOrb intensity="gentle" size={120} />
      <p className="font-serif text-lg text-text-secondary text-center max-w-[240px]">
        Start your first practice scammer call
      </p>
    </div>
  );
}

// Live state - call is in progress
function LiveState({ call }: { call: Call }) {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-center py-md">
        <BreathingOrb intensity="intense" size={80} />
      </div>

      <div className="flex-1 overflow-y-auto px-sm">
        <LiveTranscript callId={call.id} />
      </div>

      <div className="mt-md">
        <AudioControls />
      </div>
    </div>
  );
}

// Review state - completed call
function ReviewState({ call }: { call: Call }) {
  const infoDivulged = Array.isArray(call.info_divulged)
    ? call.info_divulged
    : [];

  return (
    <div className="flex flex-col h-full">
      {/* Call summary header */}
      <div className="flex items-center justify-between mb-md">
        <OutcomeBadge outcome={call.outcome} />
        <span className="text-xs text-text-secondary">
          {formatDuration(call.duration_seconds)}
        </span>
      </div>

      {/* Transcript */}
      <div className="flex-1 overflow-y-auto mb-md">
        <LiveTranscript callId={call.id} />
      </div>

      {/* Info divulged */}
      {infoDivulged.length > 0 && (
        <div className="border-t border-text-secondary/10 pt-md">
          <p className="text-xs uppercase tracking-wider text-text-secondary mb-xs">
            Information Divulged
          </p>
          <div className="flex flex-wrap gap-xs">
            {infoDivulged.map((item, i) => (
              <span
                key={i}
                className="inline-flex items-center px-sm py-xs rounded-full text-xs font-medium bg-failed-bg text-failed-text"
              >
                {String(item)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function CallPanel({ selectedCall, selectedMember }: CallPanelProps) {
  let content: React.ReactNode;

  if (!selectedCall) {
    content = <ReadyState />;
  } else if (selectedCall.status === "in_progress") {
    content = <LiveState call={selectedCall} />;
  } else {
    content = <ReviewState call={selectedCall} />;
  }

  return (
    <div className="bg-card rounded-[28px] shadow-soft p-lg flex flex-col min-h-[400px]">
      <h3 className="font-serif text-lg text-text-primary mb-md">
        {selectedCall?.status === "in_progress"
          ? "Live Call"
          : selectedCall
            ? "Call Review"
            : "Practice Call"}
      </h3>
      <div className="flex-1">{content}</div>
    </div>
  );
}
