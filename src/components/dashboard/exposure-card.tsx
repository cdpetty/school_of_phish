"use client";

import type { FamilyMember, ExposureReport } from "@/components/dashboard/dashboard-shell";

interface ExposureCardProps {
  member: FamilyMember | null;
  exposureReport: ExposureReport | null;
}

// Data fields we look for in raw Enformion data
const DISPLAY_FIELDS: { key: string; label: string; warning?: boolean }[] = [
  { key: "full_name", label: "Full Name" },
  { key: "address", label: "Home Address" },
  { key: "phone", label: "Phone Number" },
  { key: "email", label: "Email Address" },
  { key: "date_of_birth", label: "Date of Birth" },
  { key: "employer", label: "Employer" },
  { key: "relatives", label: "Known Relatives", warning: true },
  { key: "associates", label: "Known Associates", warning: true },
];

export function ExposureCard({ member, exposureReport }: ExposureCardProps) {
  if (!member) {
    return null;
  }

  const rawData = (exposureReport?.raw_data ?? {}) as Record<string, unknown>;

  return (
    <div className="bg-card rounded-[28px] shadow-soft p-lg">
      {/* Header */}
      <div className="flex items-center justify-between mb-md">
        <h2 className="font-serif text-xl text-text-primary">
          Publicly Available Data
        </h2>
        <span className="inline-flex items-center gap-xs px-sm py-xs rounded-full bg-accent-purple/10 text-accent-purple text-xs font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-accent-purple" />
          High Visibility
        </span>
      </div>

      {/* Data grid */}
      {Object.keys(rawData).length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-md">
          {DISPLAY_FIELDS.map((field) => {
            const value = rawData[field.key];
            if (value === undefined && !field.warning) return null;

            const displayValue =
              value === undefined || value === null
                ? "Not found"
                : Array.isArray(value)
                  ? value.join(", ")
                  : String(value);

            return (
              <div key={field.key}>
                <p className="text-xs uppercase tracking-wider text-text-secondary mb-xs">
                  {field.label}
                </p>
                <p
                  className={`text-sm font-medium ${
                    field.warning && value
                      ? "text-accent-purple"
                      : "text-text-primary"
                  }`}
                >
                  {displayValue}
                </p>
                {field.warning && !!value && (
                  <p className="text-xs text-accent-purple/70 mt-xs">
                    Scammers can use this to build trust
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-lg">
          <p className="text-text-secondary text-sm">
            No exposure data available for {member.full_name} yet.
          </p>
          <p className="text-text-secondary/70 text-xs mt-xs">
            Data will appear once a scan has been completed.
          </p>
        </div>
      )}
    </div>
  );
}
