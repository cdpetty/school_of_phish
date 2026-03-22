import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { lookupPerson } from "@/lib/enformion";

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const familyMemberId = body.familyMemberId || body.family_member_id;

    if (!familyMemberId) {
      return NextResponse.json(
        { error: "familyMemberId is required" },
        { status: 400 }
      );
    }

    // Fetch the family member
    const { data: member, error: memberError } = await getSupabaseAdmin()
      .from("family_members")
      .select("*")
      .eq("id", familyMemberId)
      .single();

    if (memberError || !member) {
      return NextResponse.json(
        { error: "Family member not found" },
        { status: 404 }
      );
    }

    // Check for cached exposure report
    const { data: cachedReport } = await getSupabaseAdmin()
      .from("exposure_reports")
      .select("*")
      .eq("family_member_id", familyMemberId)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (cachedReport) {
      return NextResponse.json(cachedReport);
    }

    // Call Enformion API
    const enformionData = await lookupPerson({
      fullName: member.full_name,
      phone: member.phone,
    });

    if (!enformionData) {
      return NextResponse.json(
        { error: "Failed to fetch exposure data" },
        { status: 500 }
      );
    }

    // Save to exposure_reports table
    const { data: report, error: insertError } = await getSupabaseAdmin()
      .from("exposure_reports")
      .insert({
        family_member_id: familyMemberId,
        raw_data: enformionData,
        expires_at: new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000
        ).toISOString(), // 30 days
      })
      .select()
      .single();

    if (insertError) {
      console.error("Failed to save exposure report:", insertError);
      return NextResponse.json(
        { error: "Failed to fetch exposure data" },
        { status: 500 }
      );
    }

    return NextResponse.json(report);
  } catch (error) {
    console.error("Enformion route error:", error);
    return NextResponse.json(
      { error: "Failed to fetch exposure data" },
      { status: 500 }
    );
  }
}
