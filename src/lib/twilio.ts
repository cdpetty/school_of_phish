import twilio from "twilio";

const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID!,
  process.env.TWILIO_AUTH_TOKEN!
);

export async function sendInviteSMS(params: {
  to: string;
  inviterName: string;
  inviteUrl: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    await twilioClient.messages.create({
      to: params.to,
      from: process.env.TWILIO_PHONE_NUMBER!,
      body: `${params.inviterName} invited you to School of Phish — a safe way to practice spotting scam calls. Tap to learn more: ${params.inviteUrl}`,
    });

    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Twilio SMS failed:", message);
    return { success: false, error: message };
  }
}
