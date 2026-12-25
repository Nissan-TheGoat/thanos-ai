import { getAuth } from 'firebase-admin/auth';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { MODELS, FREE_MODELS } from './config.js';

if (!getApps().length) {
  initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
}

const DAILY_LIMIT = Number(process.env.DAILY_LIMIT || 50);
// In-memory limits reset when the server restarts. For real limits, store counts in Firestore or Redis.
const usage = new Map();

const SYSTEM = {
  code: 'You are an expert programmer. Give correct, complete code with brief explanations.',
  research: 'Answer with up-to-date facts. Mention sources when you have them.',
  general: 'You are a helpful assistant. Be clear and concise.',
};
const TASKS = ['code', 'image', 'research', 'general'];

async function callOpenRouter(model, messages, extra = {}) {
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.APP_URL || 'https://thanos-ai.vercel.app',
      'X-Title': 'THANOS AI',
    },
    body: JSON.stringify({ model, messages, ...extra }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message || `Model ${model} failed`);
  return data.choices[0].message;
}

// Ask a cheap model which task(s) the request needs.
async function classify(message, models) {
  try {
    const msg = await callOpenRouter(
      models.classifier,
      [
        {
          role: 'system',
          content:
            'Classify the user request into one or more of: code, image, research, general. ' +
            'Reply with ONLY a JSON array, for example ["code"]. Use "image" only if the user wants a picture generated or edited.',
        },
        { role: 'user', content: message },
      ],
      { temperature: 0 }
    );
    const arr = JSON.parse(msg.content.match(/\[.*\]/s)[0]);
    const valid = arr.filter((t) => TASKS.includes(t));
    return valid.length ? [...new Set(valid)] : ['general'];
  } catch {
    return ['general'];
  }
}

async function runImage(models, message) {
  if (!models.image) throw new Error('Image generation is not available in free mode.');
  const m = await callOpenRouter(models.image, [{ role: 'user', content: message }], {
    modalities: ['image', 'text'],
  });
  return { text: m.content || '', images: (m.images || []).map((i) => i.image_url.url) };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // 1. Check the Firebase login token
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  let user;
  try {
    user = await getAuth().verifyIdToken(token);
  } catch {
    return res.status(401).json({ error: 'Please sign in again.' });
  }

  // 2. Daily limit per user
  const key = `${user.uid}:${new Date().toISOString().slice(0, 10)}`;
  const count = usage.get(key) || 0;
  if (count >= DAILY_LIMIT) return res.status(429).json({ error: 'Daily limit reached. Try again tomorrow.' });
  usage.set(key, count + 1);

  // 3. Validate input
  const { message } = req.body || {};
  if (!message || typeof message !== 'string' || message.length > 4000) {
    return res.status(400).json({ error: 'Invalid message.' });
  }

  const models = process.env.USE_FREE_MODELS === 'true' ? FREE_MODELS : MODELS;

  try {
    const tasks = await classify(message, models);

    // Single task: one model answers directly
    if (tasks.length === 1) {
      const t = tasks[0];
      if (t === 'image') {
        const { text, images } = await runImage(models, message);
        return res.json({ route: models.image, answer: text, images });
      }
      const m = await callOpenRouter(models[t], [
        { role: 'system', content: SYSTEM[t] },
        { role: 'user', content: message },
      ]);
      return res.json({ route: `${t} → ${models[t]}`, answer: m.content });
    }

    // Multiple tasks: run each specialist, then one model merges the results
    const images = [];
    const textTasks = tasks.filter((t) => t !== 'image');
    const parts = await Promise.all(
      textTasks.map(async (t) => {
        const m = await callOpenRouter(models[t], [
          { role: 'system', content: SYSTEM[t] },
          { role: 'user', content: message },
        ]);
        return { t, text: m.content };
      })
    );
    if (tasks.includes('image')) {
      const img = await runImage(models, message);
      images.push(...img.images);
    }

    const summary = await callOpenRouter(models.general, [
      {
        role: 'system',
        content: 'Combine the expert outputs below into one clear, well-organized answer for the user. Keep code blocks intact.',
      },
      {
        role: 'user',
        content: `User request: ${message}\n\n` + parts.map((p) => `## ${p.t}\n${p.text}`).join('\n\n'),
      },
    ]);
    return res.json({ route: tasks.join(' + '), answer: summary.content, images });
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
}
