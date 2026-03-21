"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ConsentForm({
  token,
  memberName,
}: {
  token: string;
  memberName: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [declined, setDeclined] = useState(false);

  async function handleAccept() {
    setLoading(true);
    try {
      const res = await fetch(`/api/invite/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (res.ok) {
        router.push("/invite/accepted");
      } else {
        alert("Something went wrong. Please try again.");
      }
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDecline() {
    setLoading(true);
    try {
      await fetch(`/api/invite/decline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      setDeclined(true);
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (declined) {
    return (
      <div>
        <p className="text-gray-600 text-lg">
          No problem, {memberName}. You won&apos;t receive any calls from us.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        onClick={handleAccept}
        disabled={loading}
        className="w-full max-w-xs mx-auto block bg-black text-white text-lg font-medium py-4 px-8 rounded-full hover:bg-gray-800 transition-colors disabled:opacity-50"
      >
        {loading ? "..." : "I'm in"}
      </button>
      <button
        onClick={handleDecline}
        disabled={loading}
        className="text-gray-400 hover:text-gray-600 text-sm underline transition-colors disabled:opacity-50"
      >
        No thanks
      </button>
    </div>
  );
}
