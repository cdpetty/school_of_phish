"use client";

import { useState } from "react";
import { BreathingOrb } from "@/components/breathing-orb";
import { LiveTranscript } from "@/components/dashboard/live-transcript";
import { AudioControls } from "@/components/dashboard/audio-controls";
import type { Call, FamilyMember } from "@/components/dashboard/dashboard-shell";

interface CallPanelProps {
  selectedCall: Call | null;
  selectedMember: FamilyMember | null;
  onCallStarted?: (callId: string) => void;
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
      <span className="inline-flex items-center px-4 py-2 rounded-full text-xs font-medium bg-success-bg text-success-text">
        Successfully avoided
      </span>
    );
  }
  if (outcome === "phished") {
    return (
      <span className="inline-flex items-center px-4 py-2 rounded-full text-xs font-medium bg-failed-bg text-failed-text">
        Failed the phishing attempt
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-4 py-2 rounded-full text-xs font-medium bg-muted-bg text-text-secondary">
      In progress
    </span>
  );
}

// Ready state — no call selected, show CTA
function ReadyState({
  memberId,
  memberName,
  onCallStarted,
}: {
  memberId: string;
  memberName: string;
  onCallStarted?: (callId: string) => void;
}) {
  const [triggering, setTriggering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCallNow() {
    setTriggering(true);
    setError(null);
    try {
      const res = await fetch("/api/retell/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ family_member_id: memberId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to start call");
        return;
      }

      if (data.callId && onCallStarted) {
        onCallStarted(data.callId);
      }
    } catch {
      setError("Failed to start call");
    } finally {
      setTriggering(false);
    }
  }

  return (
    <div className="flex flex-col items-center justify-center h-full gap-6">
      <BreathingOrb intensity="gentle" size={120} />
      <div className="text-center">
        <p
          className="text-lg text-text-secondary max-w-[280px] mb-2"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Practice a scam call with {memberName}
        </p>
        <p className="text-xs text-text-secondary/60">
          A realistic AI caller will phone them to test their awareness
        </p>
      </div>

      <button
        onClick={handleCallNow}
        disabled={triggering}
        className="bg-text-primary text-text-on-dark rounded-full py-4 px-8 text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {triggering ? "Connecting..." : "Start Practice Call"}
      </button>

      {error && (
        <p className="text-xs text-red-500 text-center">{error}</p>
      )}
    </div>
  );
}

// Live state — call is in progress
function LiveState({ call }: { call: Call }) {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 mb-4">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
        </span>
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
          Live Call
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        <LiveTranscript callId={call.id} />
      </div>

      <div className="mt-4">
        <AudioControls />
      </div>
    </div>
  );
}

// Review state — completed call
function ReviewState({ call }: { call: Call }) {
  const infoDivulged = Array.isArray(call.info_divulged)
    ? call.info_divulged
    : [];

  return (
    <div className="flex flex-col h-full">
      {/* Call summary header */}
      <div className="flex items-center justify-between mb-4">
        <OutcomeBadge outcome={call.outcome} />
        <span className="text-xs text-text-secondary">
          {formatDuration(call.duration_seconds)}
        </span>
      </div>

      {/* Transcript as chat bubbles */}
      <div className="flex-1 overflow-y-auto mb-4">
        <LiveTranscript callId={call.id} />
      </div>

      {/* Info divulged */}
      {infoDivulged.length > 0 && (
        <div className="border-t border-text-secondary/10 pt-4">
          <p className="text-xs uppercase tracking-wider text-text-secondary mb-2">
            Information Divulged
          </p>
          <div className="flex flex-wrap gap-2">
            {infoDivulged.map((item, i) => (
              <span
                key={i}
                className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-failed-bg text-failed-text"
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

export function CallPanel({ selectedCall, selectedMember, onCallStarted }: CallPanelProps) {
  let content: React.ReactNode;

  if (!selectedCall) {
    content = (
      <ReadyState
        memberId={selectedMember?.id ?? ""}
        memberName={selectedMember?.full_name.split(" ")[0] ?? "them"}
        onCallStarted={onCallStarted}
      />
    );
  } else if (selectedCall.status === "in_progress") {
    content = <LiveState call={selectedCall} />;
  } else {
    content = <ReviewState call={selectedCall} />;
  }

  return (
    <div className="bg-card rounded-[28px] shadow-soft p-6 pb-7 flex flex-col overflow-hidden">
      <h3
        className="text-lg text-text-primary mb-4"
        style={{ fontFamily: "var(--font-serif)" }}
      >
        {selectedCall?.status === "in_progress"
          ? "Live Phishing Demonstration"
          : selectedCall
            ? "Call Review"
            : "Practice Call"}
      </h3>
      <div className="flex-1">{content}</div>
    </div>
  );
}
