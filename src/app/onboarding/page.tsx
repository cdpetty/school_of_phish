"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type RelationshipType = "spouse" | "child" | "parent" | "sibling" | "other";

interface FormData {
  name: string;
  phone: string;
  memberName: string;
  memberPhone: string;
  memberRelationship: RelationshipType;
}

const RELATIONSHIP_OPTIONS: { value: RelationshipType; label: string }[] = [
  { value: "parent", label: "Parent" },
  { value: "spouse", label: "Spouse / Partner" },
  { value: "child", label: "Child" },
  { value: "sibling", label: "Sibling" },
  { value: "other", label: "Other" },
];

// Format phone as (XXX) XXX-XXXX as the user types
function formatPhoneNumber(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  if (digits.length === 0) return "";
  if (digits.length <= 3) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

// Strip formatting to get raw digits
function stripPhone(value: string): string {
  return value.replace(/\D/g, "");
}

function ProgressDots({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          className={`h-2 w-2 rounded-full transition-colors duration-300 ${
            i <= current ? "bg-accent-purple" : "bg-text-secondary/30"
          }`}
        />
      ))}
    </div>
  );
}

const INPUT_CLASS =
  "w-full bg-card rounded-[28px] px-6 py-4 text-lg text-text-primary placeholder:text-text-secondary/50 shadow-soft outline-none focus:ring-2 focus:ring-accent-purple/40 transition-shadow";

export default function OnboardingPage() {
  const router = useRouter();
  // Steps: 0=name, 1=phone, 2=protect question, 3=family member info
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>({
    name: "",
    phone: "",
    memberName: "",
    memberPhone: "",
    memberRelationship: "parent",
  });

  const totalDots = 3; // name, phone, protect/family
  const dotIndex = step >= 3 ? 2 : step;

  const canContinue = (() => {
    switch (step) {
      case 0:
        return form.name.trim().length > 0;
      case 1:
        return stripPhone(form.phone).length === 10;
      case 2:
        return true; // yes/no buttons handle this
      case 3:
        return (
          form.memberName.trim().length > 0 &&
          stripPhone(form.memberPhone).length === 10
        );
      default:
        return false;
    }
  })();

  async function handleComplete(addMember: boolean) {
    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      // Create/update profile
      const { error: profileError } = await supabase
        .from("profiles")
        .upsert({
          id: user.id,
          full_name: form.name,
          phone: stripPhone(form.phone),
        });

      if (profileError) throw profileError;

      // Check if family already exists
      const { data: existingFamilies } = await supabase
        .from("families")
        .select("*")
        .eq("owner_id", user.id)
        .limit(1);

      let family = existingFamilies?.[0];

      if (!family) {
        const { data: newFamily, error: familyError } = await supabase
          .from("families")
          .insert({ name: `${form.name}'s Family`, owner_id: user.id })
          .select()
          .single();

        if (familyError) throw familyError;
        family = newFamily;
      }

      // Check if self member already exists
      const { data: existingSelf } = await supabase
        .from("family_members")
        .select("id")
        .eq("family_id", family.id)
        .eq("relationship", "self")
        .limit(1);

      if (!existingSelf?.length) {
        const { error: selfError } = await supabase
          .from("family_members")
          .insert({
            family_id: family.id,
            profile_id: user.id,
            full_name: form.name,
            phone: stripPhone(form.phone),
            relationship: "self",
            status: "active",
          });

        if (selfError) throw selfError;
      }

      // Create the family member if requested
      if (addMember && form.memberName.trim()) {
        const { error: memberError } = await supabase
          .from("family_members")
          .insert({
            family_id: family.id,
            full_name: form.memberName,
            phone: stripPhone(form.memberPhone),
            relationship: form.memberRelationship,
          });

        if (memberError) throw memberError;
      }

      router.push("/reveal");
    } catch (err: unknown) {
      console.error("Onboarding error:", err);
      const message =
        err instanceof Error ? err.message : "Something went wrong";
      setError(message);
      setSubmitting(false);
    }
  }

  function handleNext() {
    if (step === 0 || step === 1) {
      setStep(step + 1);
    } else if (step === 3) {
      handleComplete(true);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && canContinue && !submitting) {
      handleNext();
    }
  }

  return (
    <div className="min-h-dvh bg-canvas flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md flex flex-col items-center gap-12">
        {/* Progress dots */}
        <ProgressDots current={dotIndex} total={totalDots} />

        {/* Step content */}
        <div className="w-full flex flex-col gap-8" onKeyDown={handleKeyDown}>
          {/* Step 0: Name */}
          {step === 0 && (
            <>
              <h1
                className="text-4xl text-text-primary leading-tight"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                What&rsquo;s your name?
              </h1>
              <input
                type="text"
                autoFocus
                placeholder="Your full name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={INPUT_CLASS}
              />
            </>
          )}

          {/* Step 1: Phone */}
          {step === 1 && (
            <>
              <h1
                className="text-4xl text-text-primary leading-tight"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                What&rsquo;s your phone number?
              </h1>
              <input
                type="tel"
                autoFocus
                placeholder="(555) 123-4567"
                value={form.phone}
                onChange={(e) =>
                  setForm({ ...form, phone: formatPhoneNumber(e.target.value) })
                }
                className={INPUT_CLASS}
              />
            </>
          )}

          {/* Step 2: Protect question */}
          {step === 2 && (
            <div className="flex flex-col items-center gap-6 text-center">
              <h1
                className="text-4xl text-text-primary leading-tight"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                Do you want to protect a family member?
              </h1>
              <p className="text-text-secondary text-sm">
                Don&rsquo;t worry. If you don&rsquo;t want to add them now, you
                can always do so later!
              </p>
              <div className="flex gap-4 w-full">
                <button
                  onClick={() => setStep(3)}
                  className="flex-1 bg-accent-purple text-text-on-dark rounded-full py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
                >
                  Yes, add someone
                </button>
                <button
                  onClick={() => handleComplete(false)}
                  disabled={submitting}
                  className="flex-1 bg-card text-text-primary rounded-full py-4 text-base font-medium shadow-soft hover:bg-canvas transition-colors disabled:opacity-50"
                >
                  {submitting ? "Setting up..." : "Skip for now"}
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Family member info */}
          {step === 3 && (
            <>
              <h1
                className="text-4xl text-text-primary leading-tight"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                Who would you like to protect?
              </h1>
              <div className="flex flex-col gap-4">
                <input
                  type="text"
                  autoFocus
                  placeholder="Their name"
                  value={form.memberName}
                  onChange={(e) =>
                    setForm({ ...form, memberName: e.target.value })
                  }
                  className={INPUT_CLASS}
                />
                <input
                  type="tel"
                  placeholder="(555) 123-4567"
                  value={form.memberPhone}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      memberPhone: formatPhoneNumber(e.target.value),
                    })
                  }
                  className={INPUT_CLASS}
                />
                <select
                  value={form.memberRelationship}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      memberRelationship: e.target.value as RelationshipType,
                    })
                  }
                  className={`${INPUT_CLASS} appearance-none cursor-pointer`}
                >
                  {RELATIONSHIP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        {/* Error message */}
        {error && (
          <p className="text-red-500 text-sm text-center">{error}</p>
        )}

        {/* Navigation (hidden on step 2 which has its own buttons) */}
        {step !== 2 && (
          <div className="w-full flex items-center justify-between">
            {step > 0 ? (
              <button
                onClick={() => setStep(step === 3 ? 2 : step - 1)}
                className="text-text-secondary hover:text-text-primary transition-colors text-sm"
              >
                Back
              </button>
            ) : (
              <div />
            )}

            <button
              onClick={handleNext}
              disabled={!canContinue || submitting}
              className="bg-accent-purple text-text-on-dark rounded-full px-8 py-4 text-base font-medium shadow-soft disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            >
              {submitting
                ? "Setting up..."
                : step === 3
                  ? "Complete"
                  : "Continue"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
