import { createClient } from "@supabase/supabase-js";
import { ConsentForm } from "./consent-form";

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // Look up family member by invite token
  const { data: member } = await getSupabaseAdmin()
    .from("family_members")
    .select("*, families!inner(organizer_id, profiles:organizer_id(full_name))")
    .eq("invite_token", token)
    .single();

  if (!member) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <h1 className="font-serif text-3xl mb-4">Invite Not Found</h1>
          <p className="text-gray-600">
            This invite link is invalid. Please check with the person who sent
            it to you.
          </p>
        </div>
      </div>
    );
  }

  // Check if token has expired
  if (
    member.consent_expires_at &&
    new Date(member.consent_expires_at) < new Date()
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <h1 className="font-serif text-3xl mb-4">Invite Expired</h1>
          <p className="text-gray-600">
            This invite link has expired. Please ask your family member to send a
            new one.
          </p>
        </div>
      </div>
    );
  }

  const inviterName =
    member.families?.profiles?.full_name ?? "Your family member";

  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="text-center max-w-lg">
        <h1 className="font-serif text-4xl md:text-5xl mb-6">
          {inviterName} invited you to School of Phish
        </h1>
        <p className="text-gray-600 text-lg mb-8 leading-relaxed">
          School of Phish helps you practice spotting scam phone calls in a safe
          environment. You&apos;ll receive simulated scam calls so you can learn
          to recognize the tactics real scammers use.
        </p>
        <p className="text-gray-500 text-sm mb-10">
          By participating, you consent to receive simulated scam calls for
          training purposes. You can opt out at any time.
        </p>
        <ConsentForm token={token} memberName={member.full_name} />
      </div>
    </div>
  );
}
