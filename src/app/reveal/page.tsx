"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BreathingOrb } from "@/components/breathing-orb";

interface ExposureReport {
  id: string;
  family_member_id: string;
  raw_data: {
    name?: string;
    addresses?: Array<{ fullAddress: string; isCurrent?: boolean }>;
    phones?: Array<{ phone: string; type?: string }>;
    emails?: Array<{ email: string }>;
    relatives?: Array<{ name: string; relationship?: string }>;
    associates?: Array<{ name: string }>;
    workplace?: Array<{ company: string; title?: string }>;
    age?: number;
    dateOfBirth?: string;
    gender?: string;
  };
}

interface DisplayItem {
  label: string;
  value: string;
  isWarning: boolean;
  note?: string;
}

function buildDisplayItems(raw: ExposureReport["raw_data"]): DisplayItem[] {
  const items: DisplayItem[] = [];

  if (raw.addresses?.length) {
    const current = raw.addresses.find((a) => a.isCurrent) || raw.addresses[0];
    items.push({
      label: "Home Address",
      value: current.fullAddress,
      isWarning: false,
      note: "Scammers use this to sound legitimate: \"I'm calling about your property...\"",
    });
    if (raw.addresses.length > 1) {
      items.push({
        label: "Previous Addresses",
        value: `${raw.addresses.length - 1} additional address${raw.addresses.length > 2 ? "es" : ""} found`,
        isWarning: false,
      });
    }
  }

  if (raw.phones?.length) {
    items.push({
      label: "Phone Numbers",
      value: raw.phones.map((p) => p.phone).join(", "),
      isWarning: false,
      note: `Found in ${raw.phones.length} database${raw.phones.length > 1 ? "s" : ""}. This is how robocallers reach you directly.`,
    });
  }

  if (raw.emails?.length) {
    items.push({
      label: "Email Addresses",
      value: raw.emails.map((e) => e.email).join(", "),
      isWarning: false,
    });
  }

  if (raw.relatives?.length) {
    const relativeNames = raw.relatives.slice(0, 5).map((r) => r.name).join(", ");
    const extra = raw.relatives.length > 5 ? ` (+${raw.relatives.length - 5} more)` : "";
    items.push({
      label: "Known Relatives",
      value: relativeNames + extra,
      isWarning: true,
      note: "Scammers impersonate relatives: \"Hi, it's [name] — I need help with something urgent.\"",
    });
  }

  if (raw.associates?.length) {
    items.push({
      label: "Known Associates",
      value: raw.associates.slice(0, 5).map((a) => a.name).join(", "),
      isWarning: true,
    });
  }

  if (raw.workplace?.length) {
    items.push({
      label: "Employer",
      value: raw.workplace.map((w) => w.title ? `${w.title} at ${w.company}` : w.company).join(", "),
      isWarning: false,
    });
  }

  if (raw.age) {
    items.push({ label: "Age", value: String(raw.age), isWarning: false });
  }

  return items;
}

export default function RevealPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<ExposureReport | null>(null);
  const [displayItems, setDisplayItems] = useState<DisplayItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadReport() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.push("/login");
          return;
        }

        // Get the user's own family member record
        const { data: member } = await supabase
          .from("family_members")
          .select("id")
          .eq("profile_id", user.id)
          .eq("relationship", "self")
          .single();

        if (!member) {
          router.push("/onboarding");
          return;
        }

        // Check if a report already exists
        const { data: existingReport } = await supabase
          .from("exposure_reports")
          .select("*")
          .eq("family_member_id", member.id)
          .order("fetched_at", { ascending: false })
          .limit(1)
          .single();

        if (existingReport) {
          setReport(existingReport as ExposureReport);
          setDisplayItems(buildDisplayItems((existingReport as ExposureReport).raw_data));
          setLoading(false);
          return;
        }

        // No report yet — trigger the scan
        const res = await fetch("/api/enformion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ family_member_id: member.id }),
        });

        if (!res.ok) {
          throw new Error("Failed to fetch exposure data");
        }

        const data = (await res.json()) as ExposureReport;
        setReport(data);
        setDisplayItems(buildDisplayItems(data.raw_data));
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Something went wrong";
        setError(message);
      } finally {
        setLoading(false);
      }
    }

    loadReport();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-canvas flex flex-col items-center justify-center gap-8 p-6">
        <BreathingOrb intensity="gentle" size={140} />
        <p
          className="text-3xl text-text-primary animate-pulse"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Scanning public records...
        </p>
        <p className="text-text-secondary text-sm">This may take a moment</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-dvh bg-canvas flex flex-col items-center justify-center gap-6 p-6">
        <p
          className="text-3xl text-text-primary"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Something went wrong
        </p>
        <p className="text-text-secondary text-sm">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="bg-accent-purple text-text-on-dark rounded-full px-8 py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!report || displayItems.length === 0) {
    return (
      <div className="min-h-dvh bg-canvas flex flex-col items-center justify-center gap-6 p-6">
        <p
          className="text-3xl text-text-primary"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Good news
        </p>
        <p className="text-text-secondary">
          We didn&rsquo;t find much publicly available data about you.
        </p>
        <button
          onClick={() => router.push("/dashboard")}
          className="bg-accent-purple text-text-on-dark rounded-full px-8 py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
        >
          Continue to your dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-2xl flex flex-col gap-8">
        {/* Header */}
        <div className="text-center flex flex-col gap-2">
          <h1
            className="text-4xl text-text-primary leading-tight md:text-5xl"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Here is what we found{" "}
            <span className="italic text-text-secondary">about you.</span>
          </h1>
          <p className="text-text-secondary">
            This is what a scammer could use to impersonate someone you trust.
          </p>
        </div>

        {/* Exposure card */}
        <div className="relative w-full bg-card rounded-[28px] shadow-soft p-8 flex flex-col gap-1">
          {/* Badge */}
          <div className="flex items-center justify-between mb-4">
            <h2
              className="text-xl text-text-primary"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              Publicly Available Data
            </h2>
            <span className="bg-accent-purple/10 text-accent-purple text-xs font-semibold uppercase tracking-wider rounded-full px-4 py-1">
              {displayItems.length} data points
            </span>
          </div>

          {/* Data items */}
          <div className="flex flex-col divide-y divide-black/5">
            {displayItems.map((item, i) => (
              <div key={i} className="flex flex-col gap-1 py-4">
                <span className="text-xs uppercase tracking-wider text-text-secondary font-medium">
                  {item.label}
                </span>
                <span
                  className={`text-base ${
                    item.isWarning
                      ? "text-accent-purple font-medium"
                      : "text-text-primary"
                  }`}
                >
                  {item.value}
                </span>
                {item.note && (
                  <span className="text-xs text-text-secondary/70 mt-1">
                    {item.note}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <button
          onClick={() => router.push("/dashboard")}
          className="w-full bg-text-primary text-text-on-dark rounded-full py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
        >
          Continue to your dashboard
        </button>
      </div>
    </div>
  );
}
