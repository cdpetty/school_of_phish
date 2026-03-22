"use client";

import { useState } from "react";
import { Sidebar } from "@/components/dashboard/sidebar";
import { ExposureCard } from "@/components/dashboard/exposure-card";
import { CallHistory } from "@/components/dashboard/call-history";
import { CallPanel } from "@/components/dashboard/call-panel";

export interface Profile {
  id: string;
  full_name: string;
  phone: string | null;
  created_at: string;
}

export interface FamilyMember {
  id: string;
  family_id: string;
  profile_id: string | null;
  full_name: string;
  phone: string;
  relationship: string | null;
  status: "invited" | "active" | "inactive";
  invite_token: string | null;
  invite_count: number;
  consent_expires_at: string | null;
  created_at: string;
}

export interface Call {
  id: string;
  family_member_id: string;
  scenario_type: string;
  status: "scheduled" | "in_progress" | "completed" | "no_answer" | "incomplete" | "failed";
  outcome: "resisted" | "phished" | "unknown";
  info_divulged: string[];
  retell_call_id: string | null;
  duration_seconds: number | null;
  scheduled_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

export interface ExposureReport {
  id: string;
  family_member_id: string;
  raw_data: Record<string, unknown>;
  fetched_at: string;
  expires_at: string;
}

interface DashboardShellProps {
  profile: Profile;
  familyMembers: FamilyMember[];
  calls: Call[];
  exposureReports: ExposureReport[];
}

export function DashboardShell({
  profile,
  familyMembers,
  calls,
  exposureReports,
}: DashboardShellProps) {
  // Default to self (the member whose profile_id matches the current user)
  const selfMember = familyMembers.find((m) => m.profile_id === profile.id);
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    selfMember?.id ?? familyMembers[0]?.id ?? ""
  );
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);

  const selectedMember = familyMembers.find((m) => m.id === selectedMemberId);
  const memberCalls = calls.filter((c) => c.family_member_id === selectedMemberId);
  const memberExposure = exposureReports.find(
    (r) => r.family_member_id === selectedMemberId
  );
  const selectedCall = selectedCallId
    ? calls.find((c) => c.id === selectedCallId) ?? null
    : null;

  const firstName = profile.full_name.split(" ")[0];

  return (
    <div className="flex h-dvh bg-canvas">
      {/* Sidebar */}
      <Sidebar
        familyMembers={familyMembers}
        selectedMemberId={selectedMemberId}
        onSelectMember={(id) => {
          setSelectedMemberId(id);
          setSelectedCallId(null);
        }}
      />

      {/* Main content */}
      <main className="flex-1 flex flex-col overflow-hidden p-12">
        {/* Greeting header */}
        <div className="mb-8 shrink-0">
          <h1 className="font-serif text-4xl text-text-primary">
            Hello {firstName},
          </h1>
          <p className="font-serif text-4xl text-text-primary italic">
            here is what we found today.
          </p>
        </div>

        {/* Exposure card (full width) */}
        <div className="mb-8 shrink-0">
          <ExposureCard
            member={selectedMember ?? null}
            exposureReport={memberExposure ?? null}
          />
        </div>

        {/* Two-column bottom — fills remaining space */}
        <div className="grid grid-cols-2 gap-8 min-h-0 flex-1">
          <CallHistory
            calls={memberCalls}
            selectedCallId={selectedCallId}
            onSelectCall={setSelectedCallId}
          />
          <CallPanel
            selectedCall={selectedCall}
            selectedMember={selectedMember ?? null}
            onCallStarted={(callId) => setSelectedCallId(callId)}
          />
        </div>
      </main>
    </div>
  );
}
