import Groq from 'groq-sdk';
import { z } from 'zod';

export const aiGuestRequestSchema = z.object({
  roomNumber: z.string().nullable(),
  requestedAction: z.enum([
    'extra_towels',
    'extra_toiletries',
    'room_cleaning',
    'skip_cleaning',
    'maintenance_request',
    'other',
  ]),
  taskOrNote: z.string().min(1),
  needsClarification: z.boolean(),
});

const SYSTEM_PROMPT = `You are a hotel housekeeping assistant. Extract structured data from a guest's natural-language request.
Return ONLY valid JSON with these exact keys:
- "roomNumber": string or null (ONLY if explicitly mentioned by the guest, e.g. "101". NEVER guess or invent a room number.)
- "requestedAction": one of "extra_towels", "extra_toiletries", "room_cleaning", "skip_cleaning", "maintenance_request", "other"
- "taskOrNote": short, accurate summary of what the guest asked for (never invent items they did not mention)
- "needsClarification": boolean (true if roomNumber is null or if the request is unclear/ambiguous)`;

export async function parseGuestRequestWithAI(rawMessage) {
  if (!process.env.GROQ_API_KEY) {
    return { ok: false, error: 'GROQ_API_KEY is not configured' };
  }

  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const completion = await groq.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: rawMessage },
      ],
    });

    const content = completion.choices?.[0]?.message?.content;
    if (!content) {
      return { ok: false, error: 'Empty response from Groq' };
    }

    const parsedJson = JSON.parse(content);
    const validated = aiGuestRequestSchema.safeParse(parsedJson);

    if (!validated.success) {
      return {
        ok: false,
        error: 'AI response failed schema validation',
      };
    }

    return { ok: true, data: validated.data };
  } catch (error) {
    console.error('Groq AI error:', error.message);
    return { ok: false, error: error.message || 'Groq API call failed' };
  }
}
