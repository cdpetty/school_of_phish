import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) {
    redirect("/onboarding");
  }

  // Fetch family owned by this user (take the most recent one)
  const { data: families } = await supabase
    .from("families")
    .select("*")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1);

  const family = families?.[0] ?? null;

  if (!family) {
    redirect("/onboarding");
  }

  // Fetch family members
  const { data: familyMembers } = await supabase
    .from("family_members")
    .select("*")
    .eq("family_id", family.id)
    .order("created_at", { ascending: true });

  // Ensure "self" is always first
  const members = (familyMembers ?? []).sort((a, b) => {
    if (a.relationship === "self") return -1;
    if (b.relationship === "self") return 1;
    return 0;
  });
  const memberIds = members.map((m) => m.id);

  // Fetch calls for all family members
  const { data: calls } = await supabase
    .from("calls")
    .select("*")
    .in("family_member_id", memberIds.length > 0 ? memberIds : ["__none__"])
    .order("created_at", { ascending: false });

  // Fetch exposure reports for all family members
  const { data: exposureReports } = await supabase
    .from("exposure_reports")
    .select("*")
    .in("family_member_id", memberIds.length > 0 ? memberIds : ["__none__"])
    .order("fetched_at", { ascending: false });

  return (
    <DashboardShell
      profile={profile}
      familyMembers={members}
      calls={calls ?? []}
      exposureReports={exposureReports ?? []}
    />
  );
}
