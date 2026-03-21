import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { sendInviteSMS } from "@/lib/twilio";
import crypto from "crypto";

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

    const { familyMemberId } = await request.json();

    if (!familyMemberId) {
      return NextResponse.json(
        { error: "familyMemberId is required" },
        { status: 400 }
      );
    }

    // Fetch the family member and verify ownership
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

    if (member.families.owner_id !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Check invite count
    if ((member.invite_count ?? 0) >= 3) {
      return NextResponse.json(
        { error: "Maximum invite attempts reached" },
        { status: 400 }
      );
    }

    // Generate invite token and set expiry
    const inviteToken = crypto.randomUUID();
    const consentExpiresAt = new Date(
      Date.now() + 14 * 24 * 60 * 60 * 1000
    ).toISOString(); // 14 days

    // Update the family member with invite info
    const { error: updateError } = await getSupabaseAdmin()
      .from("family_members")
      .update({
        invite_token: inviteToken,
        consent_expires_at: consentExpiresAt,
        invite_count: (member.invite_count ?? 0) + 1,
      })
      .eq("id", familyMemberId);

    if (updateError) {
      console.error("Failed to update invite info:", updateError);
      return NextResponse.json(
        { error: "Failed to create invite" },
        { status: 500 }
      );
    }

    // Send SMS
    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/invite/${inviteToken}`;

    // Fetch the organizer's name for the invite message
    const { data: profile } = await getSupabaseAdmin()
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .single();

    const inviterName = profile?.full_name ?? "Someone";

    const smsResult = await sendInviteSMS({
      to: member.phone,
      inviterName,
      inviteUrl,
    });

    if (!smsResult.success) {
      return NextResponse.json(
        { error: smsResult.error ?? "Failed to send SMS" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Send invite error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
