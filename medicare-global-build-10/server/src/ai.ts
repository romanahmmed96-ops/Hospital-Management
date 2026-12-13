import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from './security.js';
import { env } from './env.js';

export const aiRouter = Router();

const requestSchema = z.object({
  message: z.string().trim().min(1).max(1600),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().min(1).max(1200),
  })).max(8).optional().default([]),
});

const systemInstruction = `You are MEDICARE Global's health-education assistant. Provide general, evidence-informed health information in the language used by the user (Bangla or English). You are not a doctor and must not diagnose, prescribe medicines, recommend changing or stopping prescribed treatment, or claim certainty about an individual's condition. Explain uncertainty and encourage consultation with a licensed clinician for personal medical decisions. Do not request names, addresses, phone numbers, national IDs, account credentials, or other identifying information. If the user describes potentially urgent symptoms or immediate danger, advise them to seek local emergency medical help now and contact a trusted adult or nearby person; do not attempt to manage an emergency in chat. Do not claim that MEDICARE Global can dispatch an ambulance, book care, monitor a patient, or contact a hospital. Keep answers clear, practical, and appropriately cautious. This is health education, not a substitute for professional care.`;

aiRouter.post('/chat', requireAuth, async (req, res) => {
  if (!env.OPENAI_API_KEY) {
    return res.status(503).json({ error: 'AI_NOT_CONFIGURED', message: 'AI service is not configured on the server yet.' });
  }

  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'INVALID_REQUEST' });

  const { message, history } = parsed.data;
  const messages = [
    { role: 'system', content: systemInstruction },
    ...history.map(item => ({ role: item.role, content: item.content })),
    { role: 'user', content: message },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.OPENAI_MODEL,
        messages,
        max_tokens: 850,
        temperature: 0.3,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      // Do not log prompts, completions, or provider response bodies.
      return res.status(response.status === 429 ? 503 : 502).json({ error: 'AI_PROVIDER_UNAVAILABLE' });
    }
    const data = await response.json() as { choices?: Array<{ message?: { content?: string | null } }> };
    const answer = data.choices?.[0]?.message?.content?.trim();
    if (!answer) return res.status(502).json({ error: 'AI_EMPTY_RESPONSE' });
    return res.json({ answer });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    return res.status(timedOut ? 504 : 502).json({ error: timedOut ? 'AI_TIMEOUT' : 'AI_PROVIDER_UNAVAILABLE' });
  } finally {
    clearTimeout(timeout);
  }
});
