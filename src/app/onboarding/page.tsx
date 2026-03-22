"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Relationship = "self" | "parent" | "spouse" | "child" | "sibling" | "other";

interface Person {
  name: string;
  phone: string;
  relationship: Relationship;
}

interface PersonAnimState {
  messageIndex: number; // 0-3 = cycling messages, 4 = "complete"
  textVisible: boolean; // fade in/out toggle
}

const RESEARCH_MESSAGES = [
  "Researching this person...",
  "Identifying relatives...",
  "Identifying phone numbers...",
  "Identifying addresses...",
];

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

// Animation timing
const MSG_FADE_IN = 400;
const MSG_HOLD = 780;
const MSG_FADE_OUT = 400;
const MSG_CYCLE = MSG_FADE_IN + MSG_HOLD + MSG_FADE_OUT; // 1580ms per message
const PERSON_STAGGER = 2000; // delay between each person starting

const INPUT_CLASS =
  "w-full bg-card rounded-[28px] px-6 py-4 text-lg text-text-primary placeholder:text-text-secondary/50 shadow-soft outline-none focus:ring-2 focus:ring-accent-purple/40 transition-colors duration-[1500ms]";

const FROZEN_CLASS =
  "w-full rounded-[28px] px-6 py-4 text-lg text-white font-medium transition-colors duration-[1500ms]";

// Light purple for frozen fields
const FROZEN_STYLE = { backgroundColor: "#C4A8E8" };

// ─── Person Card (left column) ────────────────────────────
function titleCase(name: string): string {
  return name
    .split(" ")
    .map((word) => {
      if (word.length === 0) return word;
      // Handle common lowercase prefixes like "de", "van", "von", "mc", "mac"
      const lower = word.toLowerCase();
      if (["de", "van", "von", "del", "la", "le", "da", "di"].includes(lower)) {
        return lower;
      }
      // Handle Mc/Mac prefixes
      if (lower.startsWith("mc") && word.length > 2) {
        return "Mc" + word.charAt(2).toUpperCase() + word.slice(3).toLowerCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function PersonCard({ person }: { person: Person }) {
  const label =
    person.relationship === "self"
      ? "You"
      : person.relationship.charAt(0).toUpperCase() + person.relationship.slice(1);

  return (
    <div
      className="bg-card rounded-[28px] shadow-soft flex flex-col justify-center"
      style={{ height: 136, padding: "20px 24px" }}
    >
      <p className="text-[10px] uppercase tracking-widest text-accent-purple font-semibold mb-1">
        {label}
      </p>
      <p className="text-lg font-medium text-text-primary">{titleCase(person.name)}</p>
      <p className="text-lg text-text-secondary">{person.phone}</p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════
export default function OnboardingPage() {
  const router = useRouter();
  const [phase, setPhaseRaw] = useState<Phase>("self_input");
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [animStates, setAnimStates] = useState<PersonAnimState[]>([]);
  const [showCTA, setShowCTA] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [visible, setVisible] = useState(true);

  // Animated phase transition: fade out → switch phase → fade in
  const setPhase = useCallback((newPhase: Phase) => {
    setVisible(false); // start fade out
    setTimeout(() => {
      setPhaseRaw(newPhase); // switch content while invisible
      setTimeout(() => {
        setVisible(true); // fade in
        setTransitioning(false);
      }, 50);
    }, 600); // fade out duration
    setTransitioning(true);
  }, []);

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

  // ─── Run cascading animation for one person ─────────────
  function runPersonAnimation(personIndex: number): Promise<void> {
    return new Promise((resolve) => {
      let msgIdx = 0;

      function showNextMessage() {
        if (msgIdx >= RESEARCH_MESSAGES.length) {
          // All messages done → show "complete"
          setAnimStates((prev) => {
            const u = [...prev];
            u[personIndex] = { messageIndex: 4, textVisible: true };
            return u;
          });
          resolve();
          return;
        }

        // Fade in
        setAnimStates((prev) => {
          const u = [...prev];
          u[personIndex] = { messageIndex: msgIdx, textVisible: true };
          return u;
        });

        // Hold, then fade out
        setTimeout(() => {
          setAnimStates((prev) => {
            const u = [...prev];
            u[personIndex] = { messageIndex: msgIdx, textVisible: false };
            return u;
          });

          // After fade out, move to next message
          setTimeout(() => {
            msgIdx++;
            showNextMessage();
          }, MSG_FADE_OUT);
        }, MSG_FADE_IN + MSG_HOLD);
      }

      showNextMessage();
    });
  }

  // ─── Start lookups + animation ─────────────────────────
  async function startLookups() {
    setPhaseRaw("lookup");
    setVisible(true);

    // Initialize animation states
    setAnimStates(people.map(() => ({ messageIndex: -1, textVisible: false })));

    // Save to Supabase in parallel
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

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

    // Insert members + fire Enformion lookups (fire-and-forget, runs in background)
    for (const person of people) {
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

      if (member) {
        // Fire Enformion in background — don't await
        fetch("/api/enformion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ family_member_id: member.id }),
        }).catch(() => {});
      }
    }

    // Run animation sequentially — each person completes before the next starts
    for (let i = 0; i < people.length; i++) {
      await runPersonAnimation(i);
      // Brief pause between people
      if (i < people.length - 1) {
        await new Promise((r) => setTimeout(r, 500));
      }
    }

    // All complete — show CTA after a brief pause
    setTimeout(() => {
      setShowCTA(true);
    }, 800);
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
      <style jsx>{`
        @keyframes onboardFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .onboard-fade-in {
          animation: onboardFadeIn 1s ease-out forwards;
        }
        .phase-content {
          transition: opacity 0.6s ease, transform 0.6s ease;
        }
        .phase-content.phase-hidden {
          opacity: 0;
          transform: translateY(12px);
        }
        .phase-content.phase-visible {
          opacity: 1;
          transform: translateY(0);
        }
      `}</style>
      <div className="w-full max-w-5xl">
        {/* ─── Title (above the grid, aligned with inputs) ── */}
        <h1
          className={`text-3xl text-text-primary leading-tight mb-8 whitespace-nowrap phase-content ${visible ? "phase-visible" : "phase-hidden"}`}
          style={{ fontFamily: "var(--font-serif)", marginLeft: 320 }}
        >
          {phase === "self_input" && "Tell us about yourself"}
          {phase === "ask_protect" && "Do you want to protect a family member?"}
          {phase === "member_input" && "Tell us about your friend or family member"}
          {phase === "ask_another" && "Add another friend or family member?"}
          {isLookupPhase && "Looking up your exposure"}
        </h1>

        {/* ─── Main layout: fixed grid, top-aligned ── */}
        <div className="grid gap-10 items-start" style={{ gridTemplateColumns: "280px 1fr" }}>

          {/* LEFT: Person cards + animation status */}
          <div className={`flex flex-col gap-4 ${isLookupPhase ? "col-span-2" : ""}`}>
            {/* Placeholder card when no people added yet */}
            {people.length === 0 && !isLookupPhase && (
              <div
                className="bg-card rounded-[28px] shadow-soft flex flex-col justify-center opacity-30"
                style={{ height: 136, padding: "20px 24px" }}
              >
                <p className="text-[10px] uppercase tracking-widest text-accent-purple font-semibold mb-1">You</p>
                <p className="text-lg font-medium text-text-primary">First Last</p>
                <p className="text-lg text-text-secondary">XXX-XXX-XXXX</p>
              </div>
            )}

            {people.map((person, i) => {
              const anim = animStates[i];
              return (
                <div key={i} className="flex items-center gap-6">
                  {/* Card */}
                  <div className="shrink-0 w-[280px]">
                    <div className={!isLookupPhase ? "onboard-fade-in" : ""} style={!isLookupPhase ? { animationDelay: `${i * 200}ms`, animationFillMode: "backwards" } : undefined}>
                      <PersonCard person={person} />
                    </div>
                  </div>

                  {/* Animation text (only during lookup) */}
                  {isLookupPhase && anim && (
                    <div className="flex-1 min-w-[250px]">
                      {anim.messageIndex < 4 && anim.messageIndex >= 0 ? (
                        <div
                          className="rounded-[28px] flex items-center justify-center px-6 transition-all"
                          style={{
                            height: 136,
                            backgroundColor: anim.textVisible ? "#F3E8FF" : "#FAFAFE",
                            transition: `background-color ${anim.textVisible ? MSG_FADE_IN : MSG_FADE_OUT}ms ease, opacity ${anim.textVisible ? MSG_FADE_IN : MSG_FADE_OUT}ms ease`,
                          }}
                        >
                          <p
                            className="text-base italic text-accent-purple"
                            style={{
                              fontFamily: "var(--font-serif)",
                              opacity: anim.textVisible ? 1 : 0,
                              transition: `opacity ${anim.textVisible ? MSG_FADE_IN : MSG_FADE_OUT}ms ease`,
                            }}
                          >
                            {RESEARCH_MESSAGES[anim.messageIndex]}
                          </p>
                        </div>
                      ) : anim.messageIndex === 4 ? (
                        <div
                          className="rounded-[28px] shadow-soft flex items-center justify-center px-6 onboard-fade-in"
                          style={{ height: 136, backgroundColor: "#E8F5E9" }}
                        >
                          <div className="flex items-center gap-3">
                            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className="text-green-700 shrink-0">
                              <path d="M5.5 11l4 4 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              <circle cx="11" cy="11" r="10" stroke="currentColor" strokeWidth="1.5" />
                            </svg>
                            <span className="text-base font-medium text-green-800">
                              Information search complete
                            </span>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}

            {/* CTA after all complete */}
            {showCTA && (
              <div className="mt-6 onboard-fade-in">
                <button
                  onClick={() => router.push("/dashboard")}
                  className="w-full bg-card rounded-[28px] shadow-soft p-6 text-left hover:shadow-md transition-shadow group"
                >
                  <p
                    className="text-lg text-text-primary group-hover:text-accent-purple transition-colors"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    You&rsquo;re all set up and ready to start training to stop the scammers.
                  </p>
                  <p className="text-sm text-accent-purple mt-2 flex items-center gap-1">
                    Click here to get started
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </p>
                </button>
              </div>
            )}
          </div>

          {/* RIGHT: Input form / questions (never moves, top-aligned with cards) */}
          <div className={`flex flex-col gap-4 max-w-lg phase-content ${visible ? "phase-visible" : "phase-hidden"}`}>

            {/* ── Self input phase ─────────────────────────── */}
            {phase === "self_input" && (
              <div className="flex flex-col gap-4" onKeyDown={handleSelfKeyDown}>
                {/* Name field */}
                {selfNameFrozen ? (
                  <div
                    className={`${FROZEN_CLASS} cursor-pointer hover:opacity-80`}
                    style={FROZEN_STYLE}
                    onClick={() => { setSelfNameFrozen(false); setTimeout(() => nameRef.current?.focus(), 50); }}
                  >
                    {selfName}
                  </div>
                ) : (
                  <input
                    ref={nameRef}
                    type="text"
                    autoFocus
                    placeholder="Your full name"
                    value={selfName}
                    onChange={(e) => setSelfName(e.target.value)}
                    onBlur={() => { if (selfName.trim().length > 0) freezeSelfName(); }}
                    className={INPUT_CLASS}
                  />
                )}

                {/* Phone field */}
                {selfPhoneFrozen ? (
                  <div
                    className={`${FROZEN_CLASS} cursor-pointer hover:opacity-80`}
                    style={FROZEN_STYLE}
                    onClick={() => { setSelfPhoneFrozen(false); setTimeout(() => phoneRef.current?.focus(), 50); }}
                  >
                    {formatPhoneNumber(selfPhone)}
                  </div>
                ) : (
                  <input
                    ref={phoneRef}
                    type="tel"
                    placeholder="(555) 123-4567"
                    value={selfPhone}
                    onChange={(e) => setSelfPhone(formatPhoneNumber(e.target.value))}
                    onBlur={() => { if (stripPhone(selfPhone).length === 10) freezeSelfPhone(); }}
                    className={INPUT_CLASS}
                    disabled={!selfNameFrozen}
                  />
                )}

                {/* Done button — always visible */}
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      const nameValid = selfName.trim().length > 0;
                      const phoneValid = stripPhone(selfPhone).length === 10;

                      if (!selfNameFrozen && nameValid) {
                        setSelfNameFrozen(true);
                        if (!selfPhoneFrozen && phoneValid) {
                          // Both valid — freeze both and submit
                          setSelfPhoneFrozen(true);
                          setTimeout(() => submitSelf(), 100);
                        } else {
                          setTimeout(() => phoneRef.current?.focus(), 100);
                        }
                      } else if (selfNameFrozen && !selfPhoneFrozen && phoneValid) {
                        setSelfPhoneFrozen(true);
                        setTimeout(() => submitSelf(), 100);
                      } else if (selfAllFrozen) {
                        submitSelf();
                      }
                    }}
                    disabled={
                      (!selfNameFrozen && selfName.trim().length === 0) || transitioning
                    }
                    className="bg-accent-purple text-text-on-dark rounded-full px-8 py-4 text-base font-medium shadow-soft hover:opacity-90 transition-all duration-[1500ms] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {selfAllFrozen ? "Done" : "Continue"}
                  </button>
                </div>
              </div>
            )}

            {/* ── Ask protect phase ────────────────────────── */}
            {phase === "ask_protect" && (
              <div className="flex flex-col gap-4 onboard-fade-in">
                <div className="flex flex-col gap-3">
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
                  <p className="text-text-secondary text-xs text-center">
                    Don&rsquo;t worry, you can always add them later!
                  </p>
                </div>
              </div>
            )}

            {/* ── Member input phase ───────────────────────── */}
            {phase === "member_input" && (
              <div className="flex flex-col gap-4" onKeyDown={handleMemberKeyDown}>
                {/* Relationship select */}
                {memberRelFrozen ? (
                  <div
                    className={`${FROZEN_CLASS} cursor-pointer hover:opacity-80`}
                    style={FROZEN_STYLE}
                    onClick={() => { setMemberRelFrozen(false); setTimeout(() => memberRelRef.current?.focus(), 50); }}
                  >
                    {RELATIONSHIP_OPTIONS.find((o) => o.value === memberRel)?.label}
                  </div>
                ) : (
                  <div className="relative">
                    <select
                      ref={memberRelRef}
                      value={memberRel}
                      onChange={(e) => setMemberRel(e.target.value as Relationship)}
                      onBlur={() => freezeMemberRel()}
                      className={`${INPUT_CLASS} appearance-none cursor-pointer pr-12`}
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
                    <svg
                      className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-text-secondary"
                      width="16" height="16" viewBox="0 0 16 16" fill="none"
                    >
                      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                )}

                {/* Name field */}
                {memberNameFrozen ? (
                  <div
                    className={`${FROZEN_CLASS} cursor-pointer hover:opacity-80`}
                    style={FROZEN_STYLE}
                    onClick={() => { setMemberNameFrozen(false); setTimeout(() => memberNameRef.current?.focus(), 50); }}
                  >
                    {memberName}
                  </div>
                ) : (
                  <input
                    ref={memberNameRef}
                    type="text"
                    placeholder="Their full name"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    onBlur={() => { if (memberName.trim().length > 0) freezeMemberName(); }}
                    className={INPUT_CLASS}
                    disabled={!memberRelFrozen}
                  />
                )}

                {/* Phone field */}
                {memberPhoneFrozen ? (
                  <div
                    className={`${FROZEN_CLASS} cursor-pointer hover:opacity-80`}
                    style={FROZEN_STYLE}
                    onClick={() => { setMemberPhoneFrozen(false); setTimeout(() => memberPhoneRef.current?.focus(), 50); }}
                  >
                    {formatPhoneNumber(memberPhone)}
                  </div>
                ) : (
                  <input
                    ref={memberPhoneRef}
                    type="tel"
                    placeholder="(555) 123-4567"
                    value={memberPhone}
                    onChange={(e) => setMemberPhone(formatPhoneNumber(e.target.value))}
                    onBlur={() => { if (stripPhone(memberPhone).length === 10) freezeMemberPhone(); }}
                    className={INPUT_CLASS}
                    disabled={!memberNameFrozen}
                  />
                )}

                {/* Done / Continue button — always visible */}
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      const nameValid = memberName.trim().length > 0;
                      const phoneValid = stripPhone(memberPhone).length === 10;

                      if (!memberRelFrozen) {
                        setMemberRelFrozen(true);
                        if (nameValid) {
                          setMemberNameFrozen(true);
                          if (phoneValid) {
                            setMemberPhoneFrozen(true);
                            setTimeout(() => submitMember(), 100);
                          } else {
                            setTimeout(() => memberPhoneRef.current?.focus(), 100);
                          }
                        } else {
                          setTimeout(() => memberNameRef.current?.focus(), 100);
                        }
                      } else if (!memberNameFrozen && nameValid) {
                        setMemberNameFrozen(true);
                        if (phoneValid) {
                          setMemberPhoneFrozen(true);
                          setTimeout(() => submitMember(), 100);
                        } else {
                          setTimeout(() => memberPhoneRef.current?.focus(), 100);
                        }
                      } else if (memberNameFrozen && !memberPhoneFrozen && phoneValid) {
                        setMemberPhoneFrozen(true);
                        setTimeout(() => submitMember(), 100);
                      } else if (memberAllFrozen) {
                        submitMember();
                      }
                    }}
                    disabled={
                      ((memberRelFrozen && !memberNameFrozen && memberName.trim().length === 0) ||
                      (memberNameFrozen && !memberPhoneFrozen && stripPhone(memberPhone).length !== 10)) || transitioning
                    }
                    className="bg-accent-purple text-text-on-dark rounded-full px-8 py-4 text-base font-medium shadow-soft disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-all duration-[1500ms]"
                  >
                    {memberAllFrozen ? "Done" : "Continue"}
                  </button>
                </div>
              </div>
            )}

            {/* ── Ask another phase ────────────────────────── */}
            {phase === "ask_another" && (
              <div className="flex flex-col gap-4 onboard-fade-in">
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

            {/* Lookup phase: right column is empty — animation is in the left column */}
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
