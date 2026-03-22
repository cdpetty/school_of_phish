import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { createCall } from "@/lib/retell";

function formatE164(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("1") && digits.length === 11) return `+${digits}`;
  if (digits.length === 10) return `+1${digits}`;
  return `+${digits}`;
}

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(request: NextRequest) {
  try {
    // Verify authenticated user
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check feature flag
    if (process.env.CALLS_ENABLED !== "true") {
      return NextResponse.json(
        { error: "Calls are not currently enabled" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const familyMemberId = body.familyMemberId || body.family_member_id;

    if (!familyMemberId) {
      return NextResponse.json(
        { error: "familyMemberId is required" },
        { status: 400 }
      );
    }

    // Verify user owns the family member
    const { data: member, error: memberError } = await getSupabaseAdmin()
      .from("family_members")
      .select("*, families!inner(owner_id)")
      .eq("id", familyMemberId)
      .single();

    if (memberError || !member) {
      return NextResponse.json(
        { error: "Family member not found" },
        { status: 404 }
      );
    }

    if ((member.families as { owner_id: string }).owner_id !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Check member status
    if (member.status !== "active") {
      return NextResponse.json(
        { error: "Family member is not active" },
        { status: 400 }
      );
    }

    // Create call record
    const { data: callRecord, error: callError } = await getSupabaseAdmin()
      .from("calls")
      .insert({
        family_member_id: familyMemberId,
        status: "scheduled",
      })
      .select()
      .single();

    if (callError || !callRecord) {
      return NextResponse.json(
        { error: "Failed to create call record" },
        { status: 500 }
      );
    }

    // Trigger Retell call
    try {
      const retellCall = await createCall({
        fromNumber: process.env.RETELL_FROM_NUMBER || process.env.TWILIO_PHONE_NUMBER!,
        toNumber: formatE164(member.phone),
        metadata: {
          callId: callRecord.id,
          familyMemberId,
          memberName: member.full_name,
        },
      });

      // Update call record with Retell call ID
      await getSupabaseAdmin()
        .from("calls")
        .update({ retell_call_id: retellCall.call_id })
        .eq("id", callRecord.id);

      return NextResponse.json({ callId: callRecord.id });
    } catch (retellError) {
      // Mark call as failed
      await getSupabaseAdmin()
        .from("calls")
        .update({ status: "failed" })
        .eq("id", callRecord.id);

      console.error("Retell call creation failed:", retellError);
      return NextResponse.json(
        { error: "Failed to initiate call" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Trigger call error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
