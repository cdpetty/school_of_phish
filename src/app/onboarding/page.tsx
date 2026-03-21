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
  { value: "spouse", label: "Spouse / Partner" },
  { value: "child", label: "Child" },
  { value: "parent", label: "Parent" },
  { value: "sibling", label: "Sibling" },
  { value: "other", label: "Other" },
];

function ProgressDots({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center gap-xs">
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

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>({
    name: "",
    phone: "",
    memberName: "",
    memberPhone: "",
    memberRelationship: "spouse",
  });

  const canContinue = (() => {
    switch (step) {
      case 0:
        return form.name.trim().length > 0;
      case 1:
        return form.phone.trim().length >= 7;
      case 2:
        return (
          form.memberName.trim().length > 0 &&
          form.memberPhone.trim().length >= 7
        );
      default:
        return false;
    }
  })();

  async function handleComplete() {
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

      // Create profile
      const { error: profileError } = await supabase
        .from("profiles")
        .upsert({ id: user.id, full_name: form.name, phone: form.phone });

      if (profileError) throw profileError;

      // Create family
      const { data: family, error: familyError } = await supabase
        .from("families")
        .insert({ name: `${form.name}'s Family`, created_by: user.id })
        .select()
        .single();

      if (familyError) throw familyError;

      // Create self as family member
      const { error: selfError } = await supabase
        .from("family_members")
        .insert({
          family_id: family.id,
          profile_id: user.id,
          full_name: form.name,
          phone: form.phone,
          relationship: "self",
        });

      if (selfError) throw selfError;

      // Create the other family member
      const { error: memberError } = await supabase
        .from("family_members")
        .insert({
          family_id: family.id,
          full_name: form.memberName,
          phone: form.memberPhone,
          relationship: form.memberRelationship,
        });

      if (memberError) throw memberError;

      router.push("/reveal");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Something went wrong";
      setError(message);
      setSubmitting(false);
    }
  }

  function handleNext() {
    if (step < 2) {
      setStep(step + 1);
    } else {
      handleComplete();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && canContinue && !submitting) {
      handleNext();
    }
  }

  return (
    <div className="min-h-dvh bg-canvas flex flex-col items-center justify-center p-md">
      <div className="w-full max-w-md flex flex-col items-center gap-xl">
        {/* Progress dots */}
        <ProgressDots current={step} total={3} />

        {/* Step content */}
        <div className="w-full flex flex-col gap-lg" onKeyDown={handleKeyDown}>
          {step === 0 && (
            <>
              <h1 className="font-serif text-4xl text-text-primary leading-tight">
                What&rsquo;s your name?
              </h1>
              <input
                type="text"
                autoFocus
                placeholder="Your full name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full bg-card rounded-[28px] px-md py-sm text-lg text-text-primary placeholder:text-text-secondary/50 shadow-soft outline-none focus:ring-2 focus:ring-accent-purple/40 transition-shadow"
              />
            </>
          )}

          {step === 1 && (
            <>
              <h1 className="font-serif text-4xl text-text-primary leading-tight">
                What&rsquo;s your phone number?
              </h1>
              <input
                type="tel"
                autoFocus
                placeholder="(555) 123-4567"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full bg-card rounded-[28px] px-md py-sm text-lg text-text-primary placeholder:text-text-secondary/50 shadow-soft outline-none focus:ring-2 focus:ring-accent-purple/40 transition-shadow"
              />
            </>
          )}

          {step === 2 && (
            <>
              <h1 className="font-serif text-4xl text-text-primary leading-tight">
                Who would you like to protect?
              </h1>
              <div className="flex flex-col gap-sm">
                <input
                  type="text"
                  autoFocus
                  placeholder="Their name"
                  value={form.memberName}
                  onChange={(e) =>
                    setForm({ ...form, memberName: e.target.value })
                  }
                  className="w-full bg-card rounded-[28px] px-md py-sm text-lg text-text-primary placeholder:text-text-secondary/50 shadow-soft outline-none focus:ring-2 focus:ring-accent-purple/40 transition-shadow"
                />
                <input
                  type="tel"
                  placeholder="Their phone number"
                  value={form.memberPhone}
                  onChange={(e) =>
                    setForm({ ...form, memberPhone: e.target.value })
                  }
                  className="w-full bg-card rounded-[28px] px-md py-sm text-lg text-text-primary placeholder:text-text-secondary/50 shadow-soft outline-none focus:ring-2 focus:ring-accent-purple/40 transition-shadow"
                />
                <select
                  value={form.memberRelationship}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      memberRelationship: e.target.value as RelationshipType,
                    })
                  }
                  className="w-full bg-card rounded-[28px] px-md py-sm text-lg text-text-primary shadow-soft outline-none focus:ring-2 focus:ring-accent-purple/40 transition-shadow appearance-none cursor-pointer"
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

        {/* Navigation */}
        <div className="w-full flex items-center justify-between">
          {step > 0 ? (
            <button
              onClick={() => setStep(step - 1)}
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
            className="bg-accent-purple text-text-on-dark rounded-full px-lg py-sm text-base font-medium shadow-soft disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
          >
            {submitting
              ? "Setting up..."
              : step === 2
                ? "Complete"
                : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
