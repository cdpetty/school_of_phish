import Retell from "retell-sdk";

let _client: Retell | null = null;

function getClient() {
  if (!_client) {
    _client = new Retell({ apiKey: process.env.RETELL_API_KEY! });
  }
  return _client;
}

export async function createCall(params: {
  fromNumber: string;
  toNumber: string;
  metadata?: Record<string, string>;
}) {
  const call = await getClient().call.createPhoneCall({
    from_number: params.fromNumber,
    to_number: params.toNumber,
    metadata: params.metadata,
  });

  return call;
}

export function verifyWebhook(body: string, signature: string): boolean {
  try {
    Retell.verify(body, process.env.RETELL_API_KEY!, signature);
    return true;
  } catch {
    return false;
  }
}
