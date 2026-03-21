import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { scheduleCalls } from "@/inngest/functions/schedule-calls";

const handler = serve({
  client: inngest,
  functions: [scheduleCalls],
});

export const { GET, POST, PUT } = handler;
