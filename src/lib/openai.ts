import OpenAI from "openai";

let _openai: OpenAI | null = null;
function getOpenAI() {
  if (!_openai) {
    _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });
  }
  return _openai;
}

export interface TranscriptEvaluation {
  outcome: "resisted" | "phished";
  infoDivulged: string[];
  durationEngaged: number;
}

export async function evaluateTranscript(
  transcript: string
): Promise<TranscriptEvaluation> {
  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4o",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "Analyze this phone call transcript between a simulated scam caller and a participant. Determine: 1) Did the participant resist or get phished? 2) What personal information did they divulge? 3) How many seconds did they engage before becoming suspicious? Return JSON with keys: outcome ('resisted' or 'phished'), infoDivulged (array of strings), durationEngaged (number).",
      },
      {
        role: "user",
        content: transcript,
      },
    ],
  });

  const content = response.choices[0].message.content;
  return JSON.parse(content!) as TranscriptEvaluation;
}
