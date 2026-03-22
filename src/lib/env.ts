function required(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function optional(key: string): string | undefined {
  return process.env[key];
}

export const env = {
  supabase: {
    url: required("NEXT_PUBLIC_SUPABASE_URL"),
    anonKey: required("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
  },
  enformion: {
    apiKeyName: optional("ENFORMION_API_KEY_NAME"),
    accessProfileName: optional("ENFORMION_ACCESS_PROFILE_NAME"),
    accessProfilePassword: optional("ENFORMION_ACCESS_PROFILE_PASSWORD"),
  },
  openai: {
    apiKey: required("OPENAI_API_KEY"),
  },
  retell: {
    apiKey: required("RETELL_API_KEY"),
    agentId: optional("RETELL_AGENT_ID"),
  },
  twilio: {
    accountSid: required("TWILIO_ACCOUNT_SID"),
    authToken: required("TWILIO_AUTH_TOKEN"),
    phoneNumber: required("TWILIO_PHONE_NUMBER"),
  },
  app: {
    url: required("NEXT_PUBLIC_APP_URL"),
    callsEnabled: process.env.CALLS_ENABLED === "true",
  },
} as const;
