"use client";

import type { FamilyMember } from "@/components/dashboard/dashboard-shell";

interface SidebarProps {
  familyMembers: FamilyMember[];
  selectedMemberId: string;
  onSelectMember: (id: string) => void;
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
}: SidebarProps) {
  return (
    <aside className="w-[320px] shrink-0 bg-canvas border-r border-text-secondary/10 flex flex-col h-full">
      {/* Header */}
      <div className="p-lg pb-md">
        <h2 className="font-serif text-2xl text-text-primary">
          Family Network
        </h2>
      </div>

      {/* Member list */}
      <nav className="flex-1 overflow-y-auto px-sm">
        <ul className="flex flex-col gap-xs">
          {familyMembers.map((member) => {
            const isActive = member.id === selectedMemberId;
            return (
              <li key={member.id}>
                <button
                  onClick={() => onSelectMember(member.id)}
                  className={`w-full flex items-center gap-md px-md py-sm rounded-[16px] text-left transition-all duration-200 ${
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
        </ul>
      </nav>

      {/* Bottom section */}
      <div className="p-sm flex flex-col gap-sm border-t border-text-secondary/10">
        {/* Monitoring indicator */}
        <div className="flex items-center gap-xs px-md py-xs">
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

        {/* Add member button */}
        <button className="w-full flex items-center justify-center gap-xs px-md py-sm rounded-full border border-dashed border-text-secondary/30 text-text-secondary text-sm hover:border-accent-purple hover:text-accent-purple transition-colors">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path
              d="M7 1v12M1 7h12"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          Add member
        </button>
      </div>
    </aside>
  );
}
