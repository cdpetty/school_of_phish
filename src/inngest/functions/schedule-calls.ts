import { createClient } from "@supabase/supabase-js";
import { inngest } from "../client";

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export const scheduleCalls = inngest.createFunction(
  { id: "schedule-calls", triggers: [{ cron: "0 * * * *" }] },
  async ({ step }) => {
    const dueSchedules = await step.run("fetch-due-schedules", async () => {
      const { data, error } = await getSupabaseAdmin()
        .from("call_schedules")
        .select("*")
        .eq("enabled", true)
        .lte("next_call_at", new Date().toISOString());

      if (error) {
        console.error("Failed to fetch call schedules:", error);
        return [];
      }

      return data ?? [];
    });

    for (const schedule of dueSchedules) {
      await step.run(`process-schedule-${schedule.id}`, async () => {
        // Check no call already in progress for this member
        const { data: activeCalls } = await getSupabaseAdmin()
          .from("calls")
          .select("id")
          .eq("family_member_id", schedule.family_member_id)
          .eq("status", "in_progress")
          .limit(1);

        if (activeCalls && activeCalls.length > 0) {
          return; // Skip — call already in progress
        }

        // Create call record with status 'scheduled'
        await getSupabaseAdmin().from("calls").insert({
          family_member_id: schedule.family_member_id,
          status: "scheduled",
          scenario_type: "bank_fraud_alert",
        });

        // Update next_call_at based on frequency
        const nextCallAt = computeNextCallAt(
          schedule.next_call_at,
          schedule.frequency
        );

        await getSupabaseAdmin()
          .from("call_schedules")
          .update({ next_call_at: nextCallAt.toISOString() })
          .eq("id", schedule.id);
      });
    }

    return { processed: dueSchedules.length };
  }
);

function computeNextCallAt(currentNext: string, frequency: string): Date {
  const base = new Date(currentNext);

  switch (frequency) {
    case "daily":
      base.setDate(base.getDate() + 1);
      break;
    case "weekly":
      base.setDate(base.getDate() + 7);
      break;
    case "biweekly":
      base.setDate(base.getDate() + 14);
      break;
    case "monthly":
      base.setMonth(base.getMonth() + 1);
      break;
    default:
      // Default to weekly
      base.setDate(base.getDate() + 7);
  }

  return base;
}
