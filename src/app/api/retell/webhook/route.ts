import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyWebhook } from "@/lib/retell";
import { evaluateTranscript } from "@/lib/openai";

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("x-retell-signature") ?? "";

  if (!verifyWebhook(body, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(body);
  const { event: eventType, call } = event;

  try {
    switch (eventType) {
      case "call_started": {
        await getSupabaseAdmin()
          .from("calls")
          .update({
            status: "in_progress",
            started_at: new Date().toISOString(),
            retell_call_id: call.call_id,
          })
          .eq("retell_call_id", call.call_id);
        break;
      }

      case "call_ended": {
        const endedAt = new Date();
        const { data: existingCall } = await getSupabaseAdmin()
          .from("calls")
          .select("started_at")
          .eq("retell_call_id", call.call_id)
          .single();

        const duration = existingCall?.started_at
          ? Math.round(
              (endedAt.getTime() - new Date(existingCall.started_at).getTime()) /
                1000
            )
          : 0;

        await getSupabaseAdmin()
          .from("calls")
          .update({
            status: "completed",
            ended_at: endedAt.toISOString(),
            duration_seconds: duration,
          })
          .eq("retell_call_id", call.call_id);
        break;
      }

      case "call_analyzed": {
        // Save transcript messages
        if (call.transcript_object) {
          const messages = call.transcript_object.map(
            (msg: { role: string; content: string; words?: { start?: number; end?: number }[] }, index: number) => ({
              call_retell_id: call.call_id,
              role: msg.role,
              content: msg.content,
              sequence: index,
              start_ms: msg.words?.[0]?.start ?? null,
              end_ms: msg.words?.[msg.words.length - 1]?.end ?? null,
            })
          );

          await getSupabaseAdmin()
            .from("transcript_messages")
            .insert(messages);
        }

        // Build full transcript text for evaluation
        const transcriptText = call.transcript ?? "";

        if (transcriptText) {
          const evaluation = await evaluateTranscript(transcriptText);

          await getSupabaseAdmin()
            .from("calls")
            .update({
              outcome: evaluation.outcome,
              info_divulged: evaluation.infoDivulged,
              duration_engaged: evaluation.durationEngaged,
            })
            .eq("retell_call_id", call.call_id);
        }
        break;
      }
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("Retell webhook error:", error);
    return NextResponse.json({ received: true }, { status: 200 });
  }
}
