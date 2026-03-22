"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BreathingOrb } from "@/components/breathing-orb";

type Relationship = "self" | "parent" | "spouse" | "child" | "sibling" | "other";

interface Person {
  name: string;
  phone: string;
  relationship: Relationship;
  exposureSummary?: string | null;
  exposureData?: Record<string, unknown> | null;
  lookupStatus: "idle" | "loading" | "done" | "error";
}

type Phase =
  | "name"
  | "phone"
  | "ask_protect"
  | "member_name"
  | "member_phone"
  | "member_relationship"
  | "ask_another"
  | "lookup"
  | "results";

const RELATIONSHIP_OPTIONS: { value: Relationship; label: string }[] = [
  { value: "parent", label: "Parent" },
  { value: "spouse", label: "Spouse / Partner" },
  { value: "child", label: "Child" },
  { value: "sibling", label: "Sibling" },
  { value: "other", label: "Other" },
];

function formatPhoneNumber(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  if (digits.length === 0) return "";
  if (digits.length <= 3) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function stripPhone(value: string): string {
  return value.replace(/\D/g, "");
}

function buildExposureSummary(data: Record<string, unknown>): string {
  const parts: string[] = [];
  const addresses = data.addresses as unknown[] | undefined;
  const phones = data.phones as unknown[] | undefined;
  const relatives = data.relatives as unknown[] | undefined;
  const emails = data.emails as unknown[] | undefined;

  if (addresses?.length) parts.push(`${addresses.length} address${addresses.length > 1 ? "es" : ""}`);
  if (phones?.length) parts.push(`${phones.length} phone${phones.length > 1 ? "s" : ""}`);
  if (emails?.length) parts.push(`${emails.length} email${emails.length > 1 ? "s" : ""}`);
  if (relatives?.length) parts.push(`${relatives.length} relative${relatives.length > 1 ? "s" : ""}`);

  return parts.length > 0 ? parts.join(", ") + " found" : "No public data found";
}

const INPUT_CLASS =
  "w-full bg-card rounded-[28px] px-6 py-4 text-lg text-text-primary placeholder:text-text-secondary/50 shadow-soft outline-none focus:ring-2 focus:ring-accent-purple/40 transition-shadow";

// ─── Person Card ─────────────────────────────────────────
function PersonCard({
  person,
  expanded,
  onToggle,
}: {
  person: Person;
  expanded: boolean;
  onToggle: () => void;
}) {
  const label = person.relationship === "self" ? "You" : person.relationship.charAt(0).toUpperCase() + person.relationship.slice(1);

  return (
    <div className="transition-all duration-500">
      <div
        onClick={person.lookupStatus === "done" ? onToggle : undefined}
        className={`bg-card rounded-[28px] shadow-soft p-5 transition-all duration-300 ${
          person.lookupStatus === "done" ? "cursor-pointer hover:shadow-md" : ""
        }`}
      >
        <p className="text-[10px] uppercase tracking-widest text-accent-purple font-semibold mb-1">
          {label}
        </p>
        <p className="text-base font-medium text-text-primary">{person.name}</p>
        <p className="text-sm text-text-secondary">{person.phone}</p>
      </div>

      {/* Expanded exposure data */}
      {expanded && person.exposureData && (
        <div className="mt-2 bg-card rounded-[20px] shadow-soft p-5 animate-in fade-in slide-in-from-top-2 duration-300">
          <ExposureDetail data={person.exposureData} />
        </div>
      )}
    </div>
  );
}

// ─── Exposure Detail (expanded view) ─────────────────────
function ExposureDetail({ data }: { data: Record<string, unknown> }) {
  function formatArray(arr: unknown[], key: string, limit = 6): string {
    if (!Array.isArray(arr) || arr.length === 0) return "";
    const items = arr
      .map((item) => {
        if (typeof item === "string") return item;
        if (typeof item === "object" && item !== null) {
          const obj = item as Record<string, unknown>;
          return (obj[key] || obj.name || obj.fullAddress || obj.phone || obj.email || obj.company || "") as string;
        }
        return "";
      })
      .filter(Boolean);
    if (items.length > limit) {
      return items.slice(0, limit).join(", ") + ` (+${items.length - limit} more)`;
    }
    return items.join(", ");
  }

  const fields = [
    { label: "Full Name", value: data.name as string },
    data.age ? { label: "Age", value: String(data.age) } : null,
    { label: "Associated Addresses", value: formatArray(data.addresses as unknown[] || [], "fullAddress") },
    { label: "Associated Phone Numbers", value: formatArray(data.phones as unknown[] || [], "phone") },
    { label: "Email Addresses", value: formatArray(data.emails as unknown[] || [], "email") },
    { label: "Employer", value: formatArray(data.workplace as unknown[] || [], "company") },
    { label: "Known Relatives", value: formatArray(data.relatives as unknown[] || [], "name", 6), warning: true },
    { label: "Known Associates", value: formatArray(data.associates as unknown[] || [], "name", 6), warning: true },
  ].filter((f): f is { label: string; value: string; warning?: boolean } => f !== null && !!f.value);

  return (
    <div className="flex flex-col gap-3">
      {fields.map((field) => (
        <div key={field.label}>
          <p className="text-[10px] uppercase tracking-widest text-text-secondary font-medium mb-0.5">
            {field.label}
          </p>
          <p className={`text-sm ${field.warning ? "text-accent-purple" : "text-text-primary"}`}>
            {field.value}
          </p>
        </div>
      ))}
    </div>
  );
}

// ─── Exposure Summary Badge ──────────────────────────────
function ExposureBadge({
  person,
  onClick,
}: {
  person: Person;
  onClick: () => void;
}) {
  if (person.lookupStatus === "loading") {
    return (
      <div className="flex items-center gap-2 text-text-secondary">
        <div className="w-3 h-3 rounded-full border-2 border-accent-purple/30 border-t-accent-purple animate-spin" />
        <span className="text-xs">Scanning...</span>
      </div>
    );
  }

  if (person.lookupStatus === "done" && person.exposureSummary) {
    return (
      <button
        onClick={onClick}
        className="flex items-center gap-2 text-sm text-accent-purple hover:underline transition-colors"
      >
        <span>{person.exposureSummary}</span>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0">
          <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    );
  }

  if (person.lookupStatus === "error") {
    return <span className="text-xs text-red-500">Lookup failed</span>;
  }

  return null;
}

// ═══════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════
export default function OnboardingPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("name");
  const [people, setPeople] = useState<Person[]>([]);
  const [currentInput, setCurrentInput] = useState("");
  const [currentRelationship, setCurrentRelationship] = useState<Relationship>("parent");
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isLookupPhase = phase === "lookup" || phase === "results";

  // Auto-focus input when phase changes
  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [phase]);

  // ─── Input validation ──────────────────────────────────
  const canContinue = (() => {
    switch (phase) {
      case "name":
      case "member_name":
        return currentInput.trim().length > 0;
      case "phone":
      case "member_phone":
        return stripPhone(currentInput).length === 10;
      default:
        return false;
    }
  })();

  // ─── Handle continue button ────────────────────────────
  function handleContinue() {
    switch (phase) {
      case "name":
        // Store name, move to phone
        setPeople([{ name: currentInput.trim(), phone: "", relationship: "self", lookupStatus: "idle" }]);
        setCurrentInput("");
        setPhase("phone");
        break;

      case "phone":
        // Update person's phone, form card, ask about family
        setPeople((prev) => {
          const updated = [...prev];
          updated[0] = { ...updated[0], phone: formatPhoneNumber(currentInput) };
          return updated;
        });
        setCurrentInput("");
        setPhase("ask_protect");
        break;

      case "member_name":
        // Store member name temporarily, ask for phone
        setPeople((prev) => [
          ...prev,
          { name: currentInput.trim(), phone: "", relationship: currentRelationship, lookupStatus: "idle" },
        ]);
        setCurrentInput("");
        setPhase("member_phone");
        break;

      case "member_phone":
        // Update last member's phone
        setPeople((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            phone: formatPhoneNumber(currentInput),
          };
          return updated;
        });
        setCurrentInput("");
        setPhase("ask_another");
        break;
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && canContinue) {
      handleContinue();
    }
  }

  // ─── Start Enformion lookups ───────────────────────────
  async function startLookups() {
    setPhase("lookup");

    // First, save to Supabase
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    // Upsert profile
    await supabase.from("profiles").upsert({
      id: user.id,
      full_name: people[0].name,
      phone: stripPhone(people[0].phone),
    });

    // Get or create family
    const { data: existingFamilies } = await supabase
      .from("families")
      .select("*")
      .eq("owner_id", user.id)
      .limit(1);

    let family = existingFamilies?.[0];
    if (!family) {
      const { data: newFamily } = await supabase
        .from("families")
        .insert({ name: `${people[0].name}'s Family`, owner_id: user.id })
        .select()
        .single();
      family = newFamily;
    }

    if (!family) {
      setError("Failed to create family");
      return;
    }

    // Insert family members and trigger lookups in parallel
    const lookupPromises = people.map(async (person, index) => {
      // Insert family member
      const { data: member } = await supabase
        .from("family_members")
        .insert({
          family_id: family.id,
          profile_id: person.relationship === "self" ? user.id : null,
          full_name: person.name,
          phone: stripPhone(person.phone),
          relationship: person.relationship,
          status: person.relationship === "self" ? "active" : "invited",
        })
        .select()
        .single();

      if (!member) return;

      // Update status to loading
      setPeople((prev) => {
        const updated = [...prev];
        updated[index] = { ...updated[index], lookupStatus: "loading" };
        return updated;
      });

      // Call Enformion
      try {
        const res = await fetch("/api/enformion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ family_member_id: member.id }),
        });

        if (res.ok) {
          const report = await res.json();
          const rawData = report.raw_data as Record<string, unknown>;
          const summary = buildExposureSummary(rawData);

          setPeople((prev) => {
            const updated = [...prev];
            updated[index] = {
              ...updated[index],
              exposureData: rawData,
              exposureSummary: summary,
              lookupStatus: "done",
            };
            return updated;
          });
        } else {
          setPeople((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], lookupStatus: "error" };
            return updated;
          });
        }
      } catch {
        setPeople((prev) => {
          const updated = [...prev];
          updated[index] = { ...updated[index], lookupStatus: "error" };
          return updated;
        });
      }
    });

    await Promise.all(lookupPromises);
    setPhase("results");
  }

  // ─── Check if all lookups are done ─────────────────────
  const allLookupsDone = people.every((p) => p.lookupStatus === "done" || p.lookupStatus === "error");

  // ═══════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════
  return (
    <div className="min-h-dvh bg-canvas flex flex-col items-center justify-start pt-24 p-6">
      <div
        className={`w-full flex flex-col gap-6 transition-all duration-700 ease-in-out ${
          isLookupPhase ? "max-w-3xl" : "max-w-md"
        }`}
      >
        {/* ─── Built-up cards + lookup results ───────────── */}
        {isLookupPhase && (
          <div className="flex gap-8">
            {/* Left: person cards */}
            <div className="flex flex-col gap-4 w-[280px] shrink-0">
              {people.map((person, i) => (
                <PersonCard
                  key={i}
                  person={person}
                  expanded={expandedIndex === i}
                  onToggle={() => setExpandedIndex(expandedIndex === i ? null : i)}
                />
              ))}
            </div>

            {/* Right: lookup status + results */}
            <div className="flex-1 flex flex-col justify-center">
              {!allLookupsDone ? (
                <div className="flex flex-col items-center gap-6 py-8">
                  <BreathingOrb intensity="gentle" size={80} />
                  <p
                    className="text-xl text-text-primary text-center"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    Now looking up publicly available information scammers may
                    use...
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {people.map((person, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 py-3 border-b border-text-secondary/10 last:border-0"
                    >
                      <div className="flex-1">
                        <p className="text-sm font-medium text-text-primary">
                          {person.name}
                        </p>
                        <ExposureBadge
                          person={person}
                          onClick={() => setExpandedIndex(expandedIndex === i ? null : i)}
                        />
                      </div>
                    </div>
                  ))}

                  <button
                    onClick={() => router.push("/dashboard")}
                    className="mt-4 w-full bg-text-primary text-text-on-dark rounded-full py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
                  >
                    Continue to Dashboard →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── Non-lookup phases: progressive form ──────── */}
        {!isLookupPhase && (
          <>
            {/* Completed person cards */}
            {people.map((person, i) => {
              // Only show completed cards (have both name and phone)
              if (!person.phone) return null;
              return <PersonCard key={i} person={person} expanded={false} onToggle={() => {}} />;
            })}

            {/* Name bubble (after name entered, before card formed) */}
            {phase !== "name" && people[0]?.name && !people[0]?.phone && (
              <div className="inline-flex self-start">
                <span className="bg-accent-purple text-white rounded-full px-6 py-3 text-base font-medium">
                  {people[0].name}
                </span>
              </div>
            )}

            {/* Member name bubble (after member name entered, before member card formed) */}
            {phase === "member_phone" && people.length > 1 && !people[people.length - 1]?.phone && (
              <div className="inline-flex self-start">
                <span className="bg-accent-purple text-white rounded-full px-6 py-3 text-base font-medium">
                  {people[people.length - 1].name}
                </span>
              </div>
            )}

            {/* Current question */}
            <div className="flex flex-col gap-4" onKeyDown={handleKeyDown}>
              {phase === "name" && (
                <>
                  <h1
                    className="text-3xl text-text-primary leading-tight"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    What&rsquo;s your name?
                  </h1>
                  <input
                    ref={inputRef}
                    type="text"
                    autoFocus
                    placeholder="Your full name"
                    value={currentInput}
                    onChange={(e) => setCurrentInput(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </>
              )}

              {phase === "phone" && (
                <>
                  <h1
                    className="text-3xl text-text-primary leading-tight"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    What&rsquo;s your phone number?
                  </h1>
                  <input
                    ref={inputRef}
                    type="tel"
                    autoFocus
                    placeholder="(555) 123-4567"
                    value={currentInput}
                    onChange={(e) => setCurrentInput(formatPhoneNumber(e.target.value))}
                    className={INPUT_CLASS}
                  />
                </>
              )}

              {phase === "ask_protect" && (
                <div className="flex flex-col gap-4 text-center">
                  <h1
                    className="text-3xl text-text-primary leading-tight"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    Do you want to protect a family member?
                  </h1>
                  <p className="text-text-secondary text-sm">
                    Don&rsquo;t worry. If you don&rsquo;t want to add them now,
                    you can always do so later!
                  </p>
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setCurrentInput("");
                        setCurrentRelationship("parent");
                        setPhase("member_name");
                      }}
                      className="flex-1 bg-accent-purple text-text-on-dark rounded-full py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
                    >
                      Yes, add someone
                    </button>
                    <button
                      onClick={() => startLookups()}
                      className="flex-1 bg-card text-text-primary rounded-full py-4 text-base font-medium shadow-soft hover:bg-canvas transition-colors"
                    >
                      Skip for now
                    </button>
                  </div>
                </div>
              )}

              {phase === "member_name" && (
                <>
                  <h1
                    className="text-3xl text-text-primary leading-tight"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    What&rsquo;s their name?
                  </h1>
                  <input
                    ref={inputRef}
                    type="text"
                    autoFocus
                    placeholder="Their full name"
                    value={currentInput}
                    onChange={(e) => setCurrentInput(e.target.value)}
                    className={INPUT_CLASS}
                  />
                  <select
                    value={currentRelationship}
                    onChange={(e) => setCurrentRelationship(e.target.value as Relationship)}
                    className={`${INPUT_CLASS} appearance-none cursor-pointer`}
                  >
                    {RELATIONSHIP_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {phase === "member_phone" && (
                <>
                  <h1
                    className="text-3xl text-text-primary leading-tight"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    What&rsquo;s their phone number?
                  </h1>
                  <input
                    ref={inputRef}
                    type="tel"
                    autoFocus
                    placeholder="(555) 123-4567"
                    value={currentInput}
                    onChange={(e) => setCurrentInput(formatPhoneNumber(e.target.value))}
                    className={INPUT_CLASS}
                  />
                </>
              )}

              {phase === "ask_another" && (
                <div className="flex flex-col gap-4 text-center">
                  <h1
                    className="text-3xl text-text-primary leading-tight"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    Add another person?
                  </h1>
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setCurrentInput("");
                        setCurrentRelationship("parent");
                        setPhase("member_name");
                      }}
                      className="flex-1 bg-accent-purple text-text-on-dark rounded-full py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
                    >
                      Yes, add another
                    </button>
                    <button
                      onClick={() => startLookups()}
                      className="flex-1 bg-card text-text-primary rounded-full py-4 text-base font-medium shadow-soft hover:bg-canvas transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Continue button (for text input phases) */}
            {(phase === "name" || phase === "phone" || phase === "member_name" || phase === "member_phone") && (
              <div className="flex justify-end">
                <button
                  onClick={handleContinue}
                  disabled={!canContinue}
                  className="bg-accent-purple text-text-on-dark rounded-full px-8 py-4 text-base font-medium shadow-soft disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
                >
                  Continue
                </button>
              </div>
            )}
          </>
        )}

        {/* Error */}
        {error && (
          <p className="text-red-500 text-sm text-center">{error}</p>
        )}
      </div>
    </div>
  );
}
