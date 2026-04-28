'use strict';

require('dotenv').config();
const https = require('https');

const HF_API_KEY = process.env.HF_API_KEY;

// DeepSeek-V3 via HuggingFace Together router (OpenAI-compatible)
const HF_HOST = 'router.huggingface.co';
const HF_PATH = '/together/v1/chat/completions';
const MODEL   = 'deepseek-ai/DeepSeek-V3';

// Keep a short conversation history per socket (last 8 turns)
const conversationHistory = new Map();

function getHistory(socketId) {
  if (!conversationHistory.has(socketId)) {
    conversationHistory.set(socketId, []);
  }
  return conversationHistory.get(socketId);
}

function clearHistory(socketId) {
  conversationHistory.delete(socketId);
}

/**
 * Call Hugging Face (Together) with OpenAI-compatible chat completions API
 * and return bot reply text.
 */
async function getBotReply(socketId, userMessage) {
  const history = getHistory(socketId);

  // Build messages array
  const messages = [
    {
      role: 'system',
      content: 'You are a helpful, friendly, and knowledgeable AI assistant. Answer clearly and concisely.',
    },
    ...history.flatMap((t) => [
      { role: 'user',      content: t.user },
      { role: 'assistant', content: t.bot  },
    ]),
    { role: 'user', content: userMessage },
  ];

  const payload = JSON.stringify({
    model:      MODEL,
    messages,
    max_tokens: 512,
    temperature: 0.7,
    top_p:       0.95,
  });

  return new Promise((resolve) => {
    const options = {
      hostname: HF_HOST,
      path:     HF_PATH,
      method:   'POST',
      headers:  {
        'Authorization':  `Bearer ${HF_API_KEY}`,
        'Content-Type':   'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
    };

    let timedOut = false;

    const req = https.request(options, (res) => {
      console.log('[Bot] HTTP status:', res.statusCode);
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        if (timedOut) return;

        console.log('[Bot] Raw response (first 200):', data.slice(0, 200));

        let json;
        try {
          json = JSON.parse(data);
        } catch (_) {
          console.error('[Bot] JSON parse failed, raw:', data.slice(0, 300));
          resolve('⚠️ Could not parse AI response. Please try again.');
          return;
        }

        // Error response
        if (json.error) {
          console.error('[Bot] API error:', json.error);
          resolve(`⚠️ AI error: ${json.error}`);
          return;
        }

        // Standard OpenAI-format response
        const text = json?.choices?.[0]?.message?.content?.trim();
        if (!text) {
          console.error('[Bot] Unexpected structure:', JSON.stringify(json).slice(0, 300));
          resolve('I could not generate a response. Please try again.');
          return;
        }

        // Save to history (keep last 8 turns max)
        history.push({ user: userMessage, bot: text });
        if (history.length > 8) history.shift();

        resolve(text);
      });
    });

    req.on('error', (e) => {
      if (timedOut) return;
      console.error('[Bot] Request error:', e.message);
      resolve('⚠️ Could not reach AI service. Please check your connection and try again.');
    });

    req.setTimeout(45000, () => {
      timedOut = true;
      req.destroy();
      resolve('⏳ Request timed out. Please try again.');
    });

    req.write(payload);
    req.end();
  });
}

module.exports = { getBotReply, clearHistory };
