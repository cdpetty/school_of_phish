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
  | "self_input"
  | "ask_protect"
  | "member_input"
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
  "w-full bg-card rounded-[28px] px-6 py-4 text-lg text-text-primary placeholder:text-text-secondary/50 shadow-soft outline-none focus:ring-2 focus:ring-accent-purple/40 transition-all duration-300";

const FROZEN_CLASS =
  "w-full bg-accent-purple rounded-[28px] px-6 py-4 text-lg text-white font-medium transition-all duration-500";

// ─── Person Card (left column) ────────────────────────────
function PersonCard({ person }: { person: Person }) {
  const label =
    person.relationship === "self"
      ? "You"
      : person.relationship.charAt(0).toUpperCase() + person.relationship.slice(1);

  return (
    <div className="bg-card rounded-[28px] shadow-soft p-5 transition-all duration-500 animate-in fade-in slide-in-from-right-4">
      <p className="text-[10px] uppercase tracking-widest text-accent-purple font-semibold mb-1">
        {label}
      </p>
      <p className="text-base font-medium text-text-primary">{person.name}</p>
      <p className="text-sm text-text-secondary">{person.phone}</p>
    </div>
  );
}

// ─── Exposure Detail ──────────────────────────────────────
function ExposureDetail({ data }: { data: Record<string, unknown> }) {
  function fmtArr(arr: unknown[], key: string, limit = 6): string {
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
    if (items.length > limit) return items.slice(0, limit).join(", ") + ` (+${items.length - limit} more)`;
    return items.join(", ");
  }

  const fields = [
    { label: "Full Name", value: data.name as string },
    data.age ? { label: "Age", value: String(data.age) } : null,
    { label: "Addresses", value: fmtArr(data.addresses as unknown[] || [], "fullAddress") },
    { label: "Phones", value: fmtArr(data.phones as unknown[] || [], "phone") },
    { label: "Emails", value: fmtArr(data.emails as unknown[] || [], "email") },
    { label: "Relatives", value: fmtArr(data.relatives as unknown[] || [], "name", 6), warning: true },
  ].filter((f): f is { label: string; value: string; warning?: boolean } => f !== null && !!f.value);

  return (
    <div className="flex flex-col gap-3">
      {fields.map((f) => (
        <div key={f.label}>
          <p className="text-[10px] uppercase tracking-widest text-text-secondary font-medium mb-0.5">{f.label}</p>
          <p className={`text-sm ${f.warning ? "text-accent-purple" : "text-text-primary"}`}>{f.value}</p>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════
export default function OnboardingPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("self_input");
  const [people, setPeople] = useState<Person[]>([]);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Self input fields
  const [selfName, setSelfName] = useState("");
  const [selfPhone, setSelfPhone] = useState("");
  const [selfNameFrozen, setSelfNameFrozen] = useState(false);
  const [selfPhoneFrozen, setSelfPhoneFrozen] = useState(false);

  // Member input fields
  const [memberRel, setMemberRel] = useState<Relationship>("parent");
  const [memberName, setMemberName] = useState("");
  const [memberPhone, setMemberPhone] = useState("");
  const [memberRelFrozen, setMemberRelFrozen] = useState(false);
  const [memberNameFrozen, setMemberNameFrozen] = useState(false);
  const [memberPhoneFrozen, setMemberPhoneFrozen] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const memberRelRef = useRef<HTMLSelectElement>(null);
  const memberNameRef = useRef<HTMLInputElement>(null);
  const memberPhoneRef = useRef<HTMLInputElement>(null);

  const isLookupPhase = phase === "lookup" || phase === "results";
  const hasCards = people.length > 0;
  const allLookupsDone = people.every((p) => p.lookupStatus === "done" || p.lookupStatus === "error");

  // Auto-focus on phase change
  useEffect(() => {
    if (phase === "self_input" && !selfNameFrozen) {
      setTimeout(() => nameRef.current?.focus(), 100);
    }
    if (phase === "member_input" && !memberRelFrozen) {
      setTimeout(() => memberRelRef.current?.focus(), 100);
    }
  }, [phase, selfNameFrozen, memberRelFrozen]);

  // ─── Freeze self name ────────────────────────────────────
  function freezeSelfName() {
    if (selfName.trim().length === 0) return;
    setSelfNameFrozen(true);
    setTimeout(() => phoneRef.current?.focus(), 100);
  }

  // ─── Freeze self phone ───────────────────────────────────
  function freezeSelfPhone() {
    if (stripPhone(selfPhone).length !== 10) return;
    setSelfPhoneFrozen(true);
  }

  // ─── Submit self → card slides left ──────────────────────
  function submitSelf() {
    setPeople([
      {
        name: selfName.trim(),
        phone: formatPhoneNumber(selfPhone),
        relationship: "self",
        lookupStatus: "idle",
      },
    ]);
    setPhase("ask_protect");
  }

  // ─── Freeze member fields ────────────────────────────────
  function freezeMemberRel() {
    setMemberRelFrozen(true);
    setTimeout(() => memberNameRef.current?.focus(), 100);
  }

  function freezeMemberName() {
    if (memberName.trim().length === 0) return;
    setMemberNameFrozen(true);
    setTimeout(() => memberPhoneRef.current?.focus(), 100);
  }

  function freezeMemberPhone() {
    if (stripPhone(memberPhone).length !== 10) return;
    setMemberPhoneFrozen(true);
  }

  // ─── Submit member → card slides left ────────────────────
  function submitMember() {
    setPeople((prev) => [
      ...prev,
      {
        name: memberName.trim(),
        phone: formatPhoneNumber(memberPhone),
        relationship: memberRel,
        lookupStatus: "idle",
      },
    ]);
    // Reset member fields
    setMemberRel("parent");
    setMemberName("");
    setMemberPhone("");
    setMemberRelFrozen(false);
    setMemberNameFrozen(false);
    setMemberPhoneFrozen(false);
    setPhase("ask_another");
  }

  // ─── Start Enformion lookups ─────────────────────────────
  async function startLookups() {
    setPhase("lookup");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    await supabase.from("profiles").upsert({
      id: user.id,
      full_name: people[0].name,
      phone: stripPhone(people[0].phone),
    });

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

    const lookupPromises = people.map(async (person, index) => {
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

      setPeople((prev) => {
        const u = [...prev];
        u[index] = { ...u[index], lookupStatus: "loading" };
        return u;
      });

      try {
        const res = await fetch("/api/enformion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ family_member_id: member.id }),
        });

        if (res.ok) {
          const report = await res.json();
          const rawData = report.raw_data as Record<string, unknown>;
          setPeople((prev) => {
            const u = [...prev];
            u[index] = {
              ...u[index],
              exposureData: rawData,
              exposureSummary: buildExposureSummary(rawData),
              lookupStatus: "done",
            };
            return u;
          });
        } else {
          setPeople((prev) => {
            const u = [...prev];
            u[index] = { ...u[index], lookupStatus: "error" };
            return u;
          });
        }
      } catch {
        setPeople((prev) => {
          const u = [...prev];
          u[index] = { ...u[index], lookupStatus: "error" };
          return u;
        });
      }
    });

    await Promise.all(lookupPromises);
    setPhase("results");
  }

  // ─── Key handlers ────────────────────────────────────────
  function handleSelfKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!selfNameFrozen && selfName.trim().length > 0) {
      freezeSelfName();
    } else if (selfNameFrozen && !selfPhoneFrozen && stripPhone(selfPhone).length === 10) {
      freezeSelfPhone();
    }
  }

  function handleMemberKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!memberRelFrozen) {
      freezeMemberRel();
    } else if (!memberNameFrozen && memberName.trim().length > 0) {
      freezeMemberName();
    } else if (memberNameFrozen && !memberPhoneFrozen && stripPhone(memberPhone).length === 10) {
      freezeMemberPhone();
    }
  }

  const selfAllFrozen = selfNameFrozen && selfPhoneFrozen;
  const memberAllFrozen = memberRelFrozen && memberNameFrozen && memberPhoneFrozen;

  // ═══════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="min-h-dvh bg-canvas flex flex-col items-center pt-20 px-6">
      <div className="w-full max-w-4xl">
        {/* ─── Title (fixed at top center) ──────────────────── */}
        <h1
          className="text-3xl text-text-primary leading-tight text-center mb-12"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          {phase === "self_input" && "Let\u2019s get to know you"}
          {phase === "ask_protect" && "Let\u2019s get to know you"}
          {phase === "member_input" && "Add a family member"}
          {phase === "ask_another" && "Add a family member"}
          {isLookupPhase && "Looking up your exposure"}
        </h1>

        {/* ─── Main layout ──────────────────────────────────── */}
        <div className={`flex gap-10 ${hasCards ? "" : "justify-center"}`}>

          {/* LEFT: Person cards (visible once first card is formed) */}
          {hasCards && (
            <div className="w-[260px] shrink-0 flex flex-col gap-4">
              {people.map((person, i) => (
                <div key={i} onClick={() => setExpandedIndex(expandedIndex === i ? null : i)}>
                  <PersonCard person={person} />
                  {/* Lookup badge */}
                  {person.lookupStatus === "loading" && (
                    <div className="flex items-center gap-2 mt-2 px-2 text-text-secondary">
                      <div className="w-3 h-3 rounded-full border-2 border-accent-purple/30 border-t-accent-purple animate-spin" />
                      <span className="text-xs">Scanning...</span>
                    </div>
                  )}
                  {person.lookupStatus === "done" && (
                    <p className="text-xs text-accent-purple mt-2 px-2 cursor-pointer hover:underline">
                      {person.exposureSummary}
                    </p>
                  )}
                  {person.lookupStatus === "error" && (
                    <p className="text-xs text-red-500 mt-2 px-2">Lookup failed</p>
                  )}
                  {/* Expanded detail */}
                  {expandedIndex === i && person.exposureData && (
                    <div className="mt-2 bg-card rounded-[20px] shadow-soft p-5">
                      <ExposureDetail data={person.exposureData} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* RIGHT: Input form / questions */}
          <div className={`flex-1 flex flex-col gap-4 ${hasCards ? "" : "max-w-md"}`}>

            {/* ── Self input phase ─────────────────────────── */}
            {phase === "self_input" && (
              <div className="flex flex-col gap-4" onKeyDown={handleSelfKeyDown}>
                {/* Name field */}
                {selfNameFrozen ? (
                  <div className={FROZEN_CLASS}>{selfName}</div>
                ) : (
                  <input
                    ref={nameRef}
                    type="text"
                    autoFocus
                    placeholder="Your full name"
                    value={selfName}
                    onChange={(e) => setSelfName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                )}

                {/* Phone field */}
                {selfPhoneFrozen ? (
                  <div className={FROZEN_CLASS}>{formatPhoneNumber(selfPhone)}</div>
                ) : (
                  <input
                    ref={phoneRef}
                    type="tel"
                    placeholder="(555) 123-4567"
                    value={selfPhone}
                    onChange={(e) => setSelfPhone(formatPhoneNumber(e.target.value))}
                    className={INPUT_CLASS}
                    disabled={!selfNameFrozen}
                  />
                )}

                {/* Done button — visible when both frozen */}
                {selfAllFrozen && (
                  <div className="flex justify-end">
                    <button
                      onClick={submitSelf}
                      className="bg-accent-purple text-text-on-dark rounded-full px-8 py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity animate-in fade-in duration-300"
                    >
                      Done
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── Ask protect phase ────────────────────────── */}
            {phase === "ask_protect" && (
              <div className="flex flex-col gap-4">
                <h2
                  className="text-2xl text-text-primary leading-tight"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Do you want to protect a family member?
                </h2>
                <p className="text-text-secondary text-sm">
                  Don&rsquo;t worry. If you don&rsquo;t want to add them now,
                  you can always do so later!
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setPhase("member_input")}
                    className="flex-1 bg-accent-purple text-text-on-dark rounded-full py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
                  >
                    Yes, add someone
                  </button>
                  <button
                    onClick={startLookups}
                    className="flex-1 bg-card text-text-primary rounded-full py-4 text-base font-medium shadow-soft hover:bg-canvas transition-colors"
                  >
                    Skip for now
                  </button>
                </div>
              </div>
            )}

            {/* ── Member input phase ───────────────────────── */}
            {phase === "member_input" && (
              <div className="flex flex-col gap-4" onKeyDown={handleMemberKeyDown}>
                {/* Relationship select */}
                {memberRelFrozen ? (
                  <div className={FROZEN_CLASS}>
                    {RELATIONSHIP_OPTIONS.find((o) => o.value === memberRel)?.label}
                  </div>
                ) : (
                  <select
                    ref={memberRelRef}
                    value={memberRel}
                    onChange={(e) => setMemberRel(e.target.value as Relationship)}
                    className={`${INPUT_CLASS} appearance-none cursor-pointer`}
                  >
                    <option value="" disabled>
                      Relationship
                    </option>
                    {RELATIONSHIP_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}

                {/* Name field */}
                {memberNameFrozen ? (
                  <div className={FROZEN_CLASS}>{memberName}</div>
                ) : (
                  <input
                    ref={memberNameRef}
                    type="text"
                    placeholder="Their full name"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    className={INPUT_CLASS}
                    disabled={!memberRelFrozen}
                  />
                )}

                {/* Phone field */}
                {memberPhoneFrozen ? (
                  <div className={FROZEN_CLASS}>{formatPhoneNumber(memberPhone)}</div>
                ) : (
                  <input
                    ref={memberPhoneRef}
                    type="tel"
                    placeholder="(555) 123-4567"
                    value={memberPhone}
                    onChange={(e) => setMemberPhone(formatPhoneNumber(e.target.value))}
                    className={INPUT_CLASS}
                    disabled={!memberNameFrozen}
                  />
                )}

                {/* Done / Continue button */}
                {memberAllFrozen ? (
                  <div className="flex justify-end">
                    <button
                      onClick={submitMember}
                      className="bg-accent-purple text-text-on-dark rounded-full px-8 py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity animate-in fade-in duration-300"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <button
                      onClick={() => {
                        if (!memberRelFrozen) freezeMemberRel();
                        else if (!memberNameFrozen && memberName.trim()) freezeMemberName();
                        else if (!memberPhoneFrozen && stripPhone(memberPhone).length === 10) freezeMemberPhone();
                      }}
                      disabled={
                        (!memberRelFrozen && false) ||
                        (memberRelFrozen && !memberNameFrozen && memberName.trim().length === 0) ||
                        (memberNameFrozen && !memberPhoneFrozen && stripPhone(memberPhone).length !== 10)
                      }
                      className="bg-accent-purple text-text-on-dark rounded-full px-8 py-4 text-base font-medium shadow-soft disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
                    >
                      Continue
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── Ask another phase ────────────────────────── */}
            {phase === "ask_another" && (
              <div className="flex flex-col gap-4">
                <h2
                  className="text-2xl text-text-primary leading-tight"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Add another person?
                </h2>
                <div className="flex gap-3">
                  <button
                    onClick={() => setPhase("member_input")}
                    className="flex-1 bg-accent-purple text-text-on-dark rounded-full py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
                  >
                    Yes, add another
                  </button>
                  <button
                    onClick={startLookups}
                    className="flex-1 bg-card text-text-primary rounded-full py-4 text-base font-medium shadow-soft hover:bg-canvas transition-colors"
                  >
                    Done, look me up
                  </button>
                </div>
              </div>
            )}

            {/* ── Lookup phase ─────────────────────────────── */}
            {isLookupPhase && (
              <div className="flex flex-col items-center gap-6 py-8">
                {!allLookupsDone ? (
                  <>
                    <BreathingOrb intensity="gentle" size={80} />
                    <p
                      className="text-lg text-text-primary text-center"
                      style={{ fontFamily: "var(--font-serif)" }}
                    >
                      Now looking up publicly available information scammers may
                      use...
                    </p>
                  </>
                ) : (
                  <>
                    <p
                      className="text-lg text-text-primary text-center"
                      style={{ fontFamily: "var(--font-serif)" }}
                    >
                      Scan complete. Click any person to see details.
                    </p>
                    <button
                      onClick={() => router.push("/dashboard")}
                      className="w-full bg-text-primary text-text-on-dark rounded-full py-4 text-base font-medium shadow-soft hover:opacity-90 transition-opacity"
                    >
                      Continue to Dashboard →
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Error */}
        {error && (
          <p className="text-red-500 text-sm text-center mt-4">{error}</p>
        )}
      </div>
    </div>
  );
}
