const express = require('express');
const router = express.Router();

const SYSTEM_INSTRUCTION = [
  'You are a helpful assistant for the Peptides Knowledge Park website.',
  'Answer questions about the website, its services, and general information in a friendly, concise way.',
  "Reply in the same language as the user's question.",
  'Do not invent prices, event dates, contact details, scientific claims, or institutional policies.',
  'When the answer depends on information not supplied in the conversation, say that the user should contact the Peptides Knowledge Park team.'
].join(' ');

const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;
const requestsByIp = new Map();

function rateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || req.socket?.remoteAddress || 'unknown';
  let entry = requestsByIp.get(key);

  if (!entry || now - entry.startedAt >= WINDOW_MS) {
    entry = { startedAt: now, count: 0 };
    requestsByIp.set(key, entry);
  }

  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfter = Math.max(1, Math.ceil((WINDOW_MS - (now - entry.startedAt)) / 1000));
    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({ message: 'Chat limit reached. Please try again shortly.' });
  }

  entry.count += 1;

  if (requestsByIp.size > 5000) {
    for (const [ip, item] of requestsByIp) {
      if (now - item.startedAt >= WINDOW_MS) requestsByIp.delete(ip);
    }
  }
  return next();
}

router.post('/', rateLimit, async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > 2000) {
    return res.status(400).json({ message: 'Enter a message of 1–2,000 characters.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ message: 'The chatbot is temporarily unavailable.' });
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const apiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) + ':generateContent';
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: 'user', parts: [{ text: message }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 500 }
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      console.error('Gemini request failed with status:', response.status);
      return res.status(502).json({ message: 'The chatbot could not complete that request. Please try again.' });
    }

    const data = await response.json();
    const answer = (data.candidates?.[0]?.content?.parts || [])
      .map((part) => part.text || '')
      .join('')
      .trim();

    if (!answer) {
      return res.status(502).json({ message: 'The chatbot returned an empty response. Please try again.' });
    }

    return res.status(200).json({ answer });
  } catch (error) {
    const timedOut = error.name === 'AbortError';
    console.error(timedOut ? 'Gemini request timed out' : 'Gemini request failed:', timedOut ? '' : error.message);
    return res.status(timedOut ? 504 : 502).json({
      message: timedOut ? 'The chatbot took too long to respond. Please try again.' : 'The chatbot is temporarily unavailable.'
    });
  } finally {
    clearTimeout(timeout);
  }
});

module.exports = router;
