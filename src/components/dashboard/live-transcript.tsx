"use client";

import { useEffect, useState } from "react";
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

// Patterns that match sensitive data like names, addresses, phone numbers, SSNs
const SENSITIVE_PATTERNS = [
  // Phone numbers
  /\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g,
  // SSN-like
  /\d{3}-\d{2}-\d{4}/g,
  // Street addresses (number + street name)
  /\d+\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:St|Ave|Blvd|Dr|Rd|Ln|Way|Ct|Pl)\b/gi,
  // Email addresses
  /[\w.-]+@[\w.-]+\.\w+/g,
];

function highlightSensitiveData(text: string): React.ReactNode[] {
  // Collect all matches with their positions
  const matches: { start: number; end: number }[] = [];

  for (const pattern of SENSITIVE_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let match;
    while ((match = regex.exec(text)) !== null) {
      matches.push({ start: match.index, end: match.index + match[0].length });
    }
  }

  if (matches.length === 0) {
    return [text];
  }

  // Sort by start position and merge overlapping ranges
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

  // Build highlighted fragments
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (let i = 0; i < merged.length; i++) {
    const { start, end } = merged[i];
    if (cursor < start) {
      parts.push(text.slice(cursor, start));
    }
    parts.push(
      <span key={i} className="text-accent-purple font-medium">
        {text.slice(start, end)}
      </span>
    );
    cursor = end;
  }
  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }

  return parts;
}

export function LiveTranscript({ callId }: LiveTranscriptProps) {
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);

  useEffect(() => {
    const supabase = createClient();

    // Fetch existing messages
    async function fetchMessages() {
      const { data } = await supabase
        .from("transcript_messages")
        .select("*")
        .eq("call_id", callId)
        .order("timestamp_ms", { ascending: true });

      if (data) {
        setMessages(data);
      }
    }

    fetchMessages();

    // Subscribe to new messages via Realtime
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
            // Avoid duplicates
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

  if (messages.length === 0) {
    return (
      <div className="flex items-center justify-center py-lg">
        <p className="text-sm text-text-secondary italic">
          Waiting for transcript...
        </p>
      </div>
    );
  }

  return (
    <div aria-live="polite" aria-atomic={false} className="flex flex-col gap-md">
      {messages.map((msg) => (
        <div key={msg.id}>
          <p className="text-xs uppercase tracking-wider text-text-secondary mb-xs">
            {msg.speaker}
          </p>
          <p className="font-serif text-lg text-text-primary leading-relaxed">
            {highlightSensitiveData(msg.content)}
          </p>
        </div>
      ))}
    </div>
  );
}
