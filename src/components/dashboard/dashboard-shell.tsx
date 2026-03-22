"use client";

import { useState } from "react";
import { Sidebar } from "@/components/dashboard/sidebar";
import { ExposureCard } from "@/components/dashboard/exposure-card";
import { CallHistory } from "@/components/dashboard/call-history";
import { CallPanel } from "@/components/dashboard/call-panel";
import { ScheduleCard } from "@/components/dashboard/schedule-card";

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
  const [showTutorial, setShowTutorial] = useState(false);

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
          setShowTutorial(false);
        }}
        showTutorial={showTutorial}
        onToggleTutorial={() => setShowTutorial(!showTutorial)}
      />

      {/* Main content */}
      <main className="flex-1 flex flex-col overflow-hidden p-12">
        {showTutorial ? (
          <>
            {/* Tutorial header */}
            <div className="mb-8 shrink-0">
              <h1
                className="text-4xl text-text-primary mb-3"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                How does School of Phish{" "}
                <span className="italic text-text-secondary">work?</span>
              </h1>
              <p className="text-base text-text-secondary/70 max-w-2xl leading-relaxed">
                School of Phish trains you and your family to recognize phishing and social engineering attacks. We look up what scammers can find about you online, then simulate realistic scam calls so you can practice spotting them — before a real one catches you off guard.
              </p>
            </div>

            {/* Tutorial: Exposure explanation */}
            <div className="mb-8 shrink-0">
              <div className="bg-card rounded-[28px] shadow-soft p-8">
                <h2
                  className="text-xl text-text-primary mb-2"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Publicly Available Data
                </h2>
                <p className="text-sm text-text-secondary leading-relaxed mb-5">
                  We scan public records and data broker databases to show you exactly what a scammer could find about you — addresses, phone numbers, relatives, and more. Understanding your digital footprint is the first step to protecting yourself.
                </p>
                {/* Example */}
                <div className="bg-canvas rounded-[20px] p-5">
                  <p className="text-[10px] uppercase tracking-widest text-text-secondary font-medium mb-3">Example</p>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-text-secondary font-medium mb-0.5">Home Address</p>
                      <p className="text-sm text-text-primary">442 Grove St, Seattle, WA</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-text-secondary font-medium mb-0.5">Phone Number</p>
                      <p className="text-sm text-text-primary">(206) 555-0192</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-accent-purple font-medium mb-0.5">Known Relatives</p>
                      <p className="text-sm text-accent-purple">Michael Vance, Sarah Vance</p>
                      <p className="text-xs text-accent-purple/60 mt-0.5">Scammers use this to build trust</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tutorial: Three explanation cards */}
            <div className="grid grid-cols-3 gap-8 min-h-0 flex-1">
              {/* Schedule explanation */}
              <div className="bg-card rounded-[28px] shadow-soft p-6 pb-7 flex flex-col">
                <h3
                  className="text-lg text-text-primary mb-1.5"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Regularly Scheduled Calls
                </h3>
                <p className="text-xs text-text-secondary leading-relaxed mb-4">
                  Set up automatic practice phishing calls. We&rsquo;ll call at random times to test your awareness.
                </p>
                {/* Example */}
                <div className="bg-canvas rounded-[16px] p-3">
                  <p className="text-[9px] uppercase tracking-widest text-text-secondary/50 font-medium mb-2">Example</p>
                  <div className="flex flex-col gap-1.5">
                    <div className="rounded-full py-1.5 px-3 text-xs font-medium bg-card text-text-secondary">Never</div>
                    <div className="rounded-full py-1.5 px-3 text-xs font-medium bg-accent-purple text-white">Monthly ✓</div>
                    <div className="rounded-full py-1.5 px-3 text-xs font-medium bg-card text-text-secondary">Quarterly</div>
                  </div>
                </div>
              </div>

              {/* Call history explanation */}
              <div className="bg-card rounded-[28px] shadow-soft p-6 pb-7 flex flex-col">
                <h3
                  className="text-lg text-text-primary mb-1.5"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Call History
                </h3>
                <p className="text-xs text-text-secondary leading-relaxed mb-4">
                  Every practice call is logged with its outcome. Review past calls to track your progress.
                </p>
                {/* Example */}
                <div className="bg-canvas rounded-[16px] p-3">
                  <p className="text-[9px] uppercase tracking-widest text-text-secondary/50 font-medium mb-2">Example</p>
                  <div className="rounded-[10px] bg-card p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-text-secondary">Mar 15, 2026</span>
                      <span className="text-[11px] text-text-secondary">2:34</span>
                    </div>
                    <p className="text-xs font-medium text-text-primary mb-1">Bank Fraud Alert</p>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-success-bg text-success-text">
                      Successfully avoided
                    </span>
                  </div>
                </div>
              </div>

              {/* Practice call explanation */}
              <div className="bg-card rounded-[28px] shadow-soft p-6 pb-7 flex flex-col">
                <h3
                  className="text-lg text-text-primary mb-1.5"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Practice Call
                </h3>
                <p className="text-xs text-text-secondary leading-relaxed mb-4">
                  Start a realistic practice scam call with live transcription. Ends safely with coaching.
                </p>
                {/* Example: fake chat bubbles */}
                <div className="bg-canvas rounded-[16px] p-3">
                  <p className="text-[9px] uppercase tracking-widest text-text-secondary/50 font-medium mb-2">Example</p>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-start">
                      <div className="bg-card rounded-xl rounded-bl-sm px-2.5 py-1.5 max-w-[85%]">
                        <p className="text-[9px] font-medium text-text-secondary/50 mb-0.5">Scam Caller</p>
                        <p className="text-[11px] text-text-primary leading-snug">&ldquo;Hi, this is your bank&rsquo;s fraud dept...&rdquo;</p>
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <div className="bg-accent-purple rounded-xl rounded-br-sm px-2.5 py-1.5 max-w-[85%]">
                        <p className="text-[9px] font-medium text-white/50 mb-0.5">You</p>
                        <p className="text-[11px] text-white leading-snug">&ldquo;I&rsquo;ll call them directly.&rdquo;</p>
                      </div>
                    </div>
                    <div className="flex justify-start">
                      <div className="bg-success-bg rounded-xl rounded-bl-sm px-2.5 py-1.5">
                        <p className="text-[11px] text-success-text font-medium">✓ You spotted the scam!</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Greeting header */}
            <div className="mb-8 shrink-0">
              <h1
                className="text-4xl text-text-primary"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                Hello {firstName},{" "}
                <span className="italic text-text-secondary">
                  let&rsquo;s stop the scammers from getting to you.
                </span>
              </h1>
            </div>

            {/* Exposure card (full width) */}
            <div className="mb-8 shrink-0">
              <ExposureCard
                member={selectedMember ?? null}
                exposureReport={memberExposure ?? null}
              />
            </div>

            {/* Three-column bottom — fills remaining space */}
            <div className="grid grid-cols-3 gap-8 min-h-0 flex-1">
              <ScheduleCard memberId={selectedMemberId} />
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
          </>
        )}
      </main>
    </div>
  );
}
