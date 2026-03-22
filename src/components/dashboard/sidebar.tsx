"use client";

import type { FamilyMember } from "@/components/dashboard/dashboard-shell";

interface SidebarProps {
  familyMembers: FamilyMember[];
  selectedMemberId: string;
  onSelectMember: (id: string) => void;
  showTutorial?: boolean;
  onToggleTutorial?: () => void;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatRelationship(rel: string | null): string {
  if (!rel) return "";
  if (rel === "self") return "You";
  return rel.charAt(0).toUpperCase() + rel.slice(1);
}

export function Sidebar({
  familyMembers,
  selectedMemberId,
  onSelectMember,
  showTutorial,
  onToggleTutorial,
}: SidebarProps) {
  return (
    <aside className="w-[320px] shrink-0 bg-canvas border-r border-text-secondary/10 flex flex-col h-full">
      {/* Header */}
      <div className="p-8 pb-6">
        <h2 className="font-serif text-2xl text-text-primary">
          School of Phish
        </h2>
      </div>

      {/* How does it work card */}
      <div className="px-4 mb-3">
        <button
          onClick={onToggleTutorial}
          className={`w-full rounded-[28px] p-5 text-left transition-all duration-300 ${
            showTutorial
              ? "bg-accent-purple text-white shadow-soft"
              : "bg-card shadow-soft hover:shadow-md"
          }`}
        >
          <div className="flex items-center gap-3">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className={showTutorial ? "text-white" : "text-accent-purple"}>
              <circle cx="10" cy="10" r="9" stroke="currentColor" strokeWidth="1.5" />
              <path d="M10 9v5M10 6.5v.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span className={`text-sm font-medium ${showTutorial ? "text-white" : "text-text-primary"}`}>
              How does School of Phish work?
            </span>
          </div>
        </button>
      </div>

      {/* Member list */}
      <nav className="flex-1 overflow-y-auto px-4">
        <ul className="flex flex-col gap-2">
          {familyMembers.map((member) => {
            const isActive = member.id === selectedMemberId;
            return (
              <li key={member.id}>
                <button
                  onClick={() => onSelectMember(member.id)}
                  className={`w-full flex items-center gap-6 px-6 py-4 rounded-[16px] text-left transition-all duration-200 ${
                    isActive
                      ? "bg-gradient-to-r from-[#F3E8FF] to-[#E8E0F5]"
                      : "hover:bg-card"
                  }`}
                >
                  {/* Avatar */}
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium shrink-0 ${
                      isActive
                        ? "bg-accent-purple text-text-on-dark"
                        : "bg-text-secondary/10 text-text-primary"
                    }`}
                  >
                    {getInitials(member.full_name)}
                  </div>

                  {/* Name + relationship */}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text-primary truncate">
                      {member.full_name}
                    </p>
                    {member.relationship && (
                      <p className="text-xs text-text-secondary truncate">
                        {formatRelationship(member.relationship)}
                      </p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}

          {/* Add member button — right below the member list */}
          <li>
            <button className="w-full flex items-center gap-6 px-6 py-4 rounded-[16px] border border-dashed border-text-secondary/30 text-left transition-all duration-200 hover:border-accent-purple group">
              <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 border border-dashed border-text-secondary/30 group-hover:border-accent-purple transition-colors">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-text-secondary group-hover:text-accent-purple transition-colors">
                  <path
                    d="M7 1v12M1 7h12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <p className="text-sm text-text-secondary group-hover:text-accent-purple transition-colors">
                Protect another friend or family member
              </p>
            </button>
          </li>
        </ul>
      </nav>

      {/* Bottom section */}
      <div className="p-4 border-t border-text-secondary/10">
        {/* Monitoring indicator */}
        <div className="flex items-center gap-2 px-6 py-2">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            className="text-green-600 shrink-0"
          >
            <path
              d="M8 1L2 4v4c0 3.5 2.5 6.5 6 7.5 3.5-1 6-4 6-7.5V4L8 1z"
              fill="currentColor"
              fillOpacity="0.2"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-xs text-green-700 font-medium">
            Monitoring Active
          </span>
        </div>
      </div>
    </aside>
  );
}
