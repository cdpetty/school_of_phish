"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BreathingOrb } from "@/components/breathing-orb";

interface ExposureItem {
  label: string;
  value: string;
  isWarning?: boolean;
}

interface ExposureReport {
  family_member_id: string;
  items: ExposureItem[];
  risk_level: string;
}

export default function RevealPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<ExposureReport | null>(null);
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
        const { data: member, error: memberError } = await supabase
          .from("family_members")
          .select("id")
          .eq("profile_id", user.id)
          .eq("relationship", "self")
          .single();

        if (memberError || !member) {
          router.push("/onboarding");
          return;
        }

        // Check if a report already exists
        const { data: existingReport } = await supabase
          .from("exposure_reports")
          .select("*")
          .eq("family_member_id", member.id)
          .single();

        if (existingReport) {
          setReport(existingReport as ExposureReport);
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

        const data = await res.json();
        setReport(data as ExposureReport);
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
      <div className="min-h-dvh bg-canvas flex flex-col items-center justify-center gap-lg p-md">
        <BreathingOrb intensity="gentle" size={140} />
        <p className="font-serif text-2xl text-text-primary animate-pulse">
          Scanning public records...
        </p>
        <p className="text-text-secondary text-sm">
          This may take a moment
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-dvh bg-canvas flex flex-col items-center justify-center gap-md p-md">
        <p className="font-serif text-2xl text-text-primary">
          Something went wrong
        </p>
        <p className="text-text-secondary text-sm">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="bg-accent-purple text-text-on-dark rounded-full px-lg py-sm text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!report) {
    return null;
  }

  return (
    <div className="min-h-dvh bg-canvas flex flex-col items-center justify-center p-md">
      <div className="w-full max-w-lg flex flex-col gap-lg">
        {/* Header */}
        <div className="text-center flex flex-col gap-xs">
          <h1 className="font-serif text-4xl text-text-primary leading-tight">
            Your digital footprint
          </h1>
          <p className="text-text-secondary">
            Here&rsquo;s what we found in public records
          </p>
        </div>

        {/* Exposure card */}
        <div className="relative w-full bg-card rounded-[28px] shadow-soft p-lg flex flex-col gap-md">
          {/* Badge */}
          <span className="absolute top-md right-md bg-accent-purple/10 text-accent-purple text-xs font-semibold uppercase tracking-wider rounded-full px-sm py-1">
            High Visibility
          </span>

          {/* Data items */}
          <div className="flex flex-col gap-md pt-sm">
            {report.items.map((item, i) => (
              <div key={i} className="flex flex-col gap-1">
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
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <button
          onClick={() => router.push("/dashboard")}
          className="w-full bg-accent-purple text-text-on-dark rounded-full py-sm text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
        >
          Continue to your dashboard
        </button>
      </div>
    </div>
  );
}
