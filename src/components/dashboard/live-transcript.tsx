"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface TranscriptMessage {
  id: string;
  call_id: string;
  speaker: string;
  content: string;
  timestamp_ms: number;
  created_at: string;
}

interface LiveTranscriptProps {
  callId: string;
}

// Patterns that match sensitive data
const SENSITIVE_PATTERNS = [
  /\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g,
  /\d{3}-\d{2}-\d{4}/g,
  /\d+\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:St|Ave|Blvd|Dr|Rd|Ln|Way|Ct|Pl)\b/gi,
  /[\w.-]+@[\w.-]+\.\w+/g,
];

function highlightSensitiveData(text: string): React.ReactNode[] {
  const matches: { start: number; end: number }[] = [];

  for (const pattern of SENSITIVE_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let match;
    while ((match = regex.exec(text)) !== null) {
      matches.push({ start: match.index, end: match.index + match[0].length });
    }
  }

  if (matches.length === 0) return [text];

  matches.sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [matches[0]];
  for (let i = 1; i < matches.length; i++) {
    const last = merged[merged.length - 1];
    if (matches[i].start <= last.end) {
      last.end = Math.max(last.end, matches[i].end);
    } else {
      merged.push(matches[i]);
    }
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (let i = 0; i < merged.length; i++) {
    const { start, end } = merged[i];
    if (cursor < start) parts.push(text.slice(cursor, start));
    parts.push(
      <span key={i} className="text-accent-purple font-medium">
        {text.slice(start, end)}
      </span>
    );
    cursor = end;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

export function LiveTranscript({ callId }: LiveTranscriptProps) {
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();

    async function fetchMessages() {
      const { data } = await supabase
        .from("transcript_messages")
        .select("*")
        .eq("call_id", callId)
        .order("timestamp_ms", { ascending: true });

      if (data) setMessages(data);
    }

    fetchMessages();

    const channel = supabase
      .channel(`transcript-${callId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "transcript_messages",
          filter: `call_id=eq.${callId}`,
        },
        (payload) => {
          const newMessage = payload.new as TranscriptMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMessage.id)) return prev;
            return [...prev, newMessage].sort(
              (a, b) => a.timestamp_ms - b.timestamp_ms
            );
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [callId]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex items-center justify-center py-8">
        <p className="text-sm text-text-secondary italic">
          Waiting for transcript...
        </p>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      aria-live="polite"
      aria-atomic={false}
      className="flex flex-col gap-3 overflow-y-auto"
    >
      {messages.map((msg) => {
        const isAgent = msg.speaker === "agent";
        return (
          <div
            key={msg.id}
            className={`flex ${isAgent ? "justify-start" : "justify-end"}`}
          >
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                isAgent
                  ? "bg-canvas text-text-primary rounded-bl-sm"
                  : "bg-accent-purple text-white rounded-br-sm"
              }`}
            >
              <p className="text-xs font-medium mb-1 opacity-60">
                {isAgent ? "Scam Caller" : "Participant"}
              </p>
              <p className="text-sm leading-relaxed">
                {highlightSensitiveData(msg.content)}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
