"use client";

import type { FamilyMember, ExposureReport } from "@/components/dashboard/dashboard-shell";

interface ExposureCardProps {
  member: FamilyMember | null;
  exposureReport: ExposureReport | null;
}

function formatArray(arr: unknown[], displayKey: string, limit?: number): string {
  if (!Array.isArray(arr) || arr.length === 0) return "";
  const items = arr
    .map((item) => {
      if (typeof item === "string") return item;
      if (typeof item === "object" && item !== null) {
        const obj = item as Record<string, unknown>;
        return (obj[displayKey] || obj.name || obj.fullAddress || obj.phone || obj.email || "") as string;
      }
      return String(item);
    })
    .filter(Boolean);

  if (limit && items.length > limit) {
    return items.slice(0, limit).join(", ") + ` (+${items.length - limit} more)`;
  }
  return items.join(", ");
}

export function ExposureCard({ member, exposureReport }: ExposureCardProps) {
  if (!member) return null;

  const raw = (exposureReport?.raw_data ?? {}) as Record<string, unknown>;
  const hasData = Object.keys(raw).length > 0;

  const name = (raw.name as string) || member.full_name;
  const age = raw.age as number | undefined;
  const phones = formatArray(raw.phones as unknown[] || [], "phone");
  const addresses = formatArray(raw.addresses as unknown[] || [], "fullAddress");
  const emails = formatArray(raw.emails as unknown[] || [], "email");
  const relatives = formatArray(raw.relatives as unknown[] || [], "name", 6);
  const associates = formatArray(raw.associates as unknown[] || [], "name", 6);
  const workplace = formatArray(raw.workplace as unknown[] || [], "company");

  const fields = [
    { label: "Full Name", value: name },
    age ? { label: "Age", value: String(age) } : null,
    phones ? { label: "Associated Phone Numbers", value: phones } : null,
    addresses ? { label: "Associated Addresses", value: addresses } : null,
    emails ? { label: "Email Addresses", value: emails } : null,
    workplace ? { label: "Employer", value: workplace } : null,
    relatives ? { label: "Known Relatives", value: relatives, warning: true } : null,
    associates ? { label: "Known Associates", value: associates, warning: true } : null,
  ].filter(Boolean) as Array<{ label: string; value: string; warning?: boolean }>;

  return (
    <div className="bg-card rounded-[28px] shadow-soft p-6 pb-7">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h2
          className="text-xl text-text-primary"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Publicly Available Data
        </h2>
        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent-purple/10 text-accent-purple text-xs font-semibold uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-accent-purple" />
          High Visibility
        </span>
      </div>
      <p className="text-sm text-text-secondary/60 mb-6">
        This is the easily obtainable publicly available data that scammers will use to convince you they are authentic
      </p>

      {hasData ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {fields.map((field) => (
            <div key={field.label}>
              <p className="text-xs uppercase tracking-wider text-text-secondary font-medium mb-1">
                {field.label}
              </p>
              <p
                className={`text-sm ${
                  field.warning
                    ? "text-accent-purple font-medium"
                    : "text-text-primary"
                }`}
              >
                {field.value}
              </p>
              {field.warning && (
                <p className="text-xs text-accent-purple/70 mt-1">
                  Scammers use this to build trust
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8">
          <p className="text-text-secondary text-sm">
            No exposure data available for {member.full_name} yet.
          </p>
        </div>
      )}
    </div>
  );
}
