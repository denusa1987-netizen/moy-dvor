import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getUser, saveState, linkReferral, stats } from './store.js';
import { validateInitData } from './auth.js';
import { renderHero } from './render.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 5599;
const BOT_TOKEN = process.env.BOT_TOKEN || '';
const REFERRAL_BONUS = 5000; // ₽ скидки обоим за приглашённого друга

const app = express();
app.use(express.json());
// serve the mini app (index.html one level up)
app.use(express.static(path.join(__dirname, '..')));

// --- auth middleware: verify Telegram initData, attach req.uid ---
function auth(req, res, next) {
  const initData = req.get('X-Init-Data') || req.body?.initData || '';
  // Dev fallback: allow ?uid= when no bot token configured (local testing only)
  if (!BOT_TOKEN) {
    req.uid = String(req.query.uid || req.body?.uid || 'dev');
    return next();
  }
  const v = validateInitData(initData, BOT_TOKEN);
  if (!v.ok || !v.user) return res.status(401).json({ error: 'bad initData' });
  req.uid = String(v.user.id);
  req.startParam = v.startParam;
  next();
}

app.get('/api/state', auth, (req, res) => {
  const u = getUser(req.uid);
  res.json({ state: u.state, refCount: u.refCount || 0 });
});

app.post('/api/state', auth, (req, res) => {
  const state = req.body?.state;
  if (!state || typeof state !== 'object') return res.status(400).json({ error: 'no state' });
  // Light anti-cheat clamp: never let client claim more discount than the cap.
  if (typeof state.kp === 'number') state.kp = Math.max(0, Math.min(state.kp, 150000));
  saveState(req.uid, state);
  res.json({ ok: true });
});

// Called on first open with a start_param (referral). Grants bonus to both once.
app.post('/api/referral', auth, (req, res) => {
  const refId = String(req.startParam || req.body?.ref || '').replace(/^ref/, '');
  if (!refId) return res.json({ credited: false });
  const linked = linkReferral(req.uid, refId);
  if (!linked) return res.json({ credited: false });
  // grant bonus KP to both
  for (const id of [req.uid, refId]) {
    const u = getUser(id);
    if (!u.state) u.state = { day: 1, coins: 120, kp: 0, lvl: {}, done: false };
    u.state.kp = Math.min(150000, (u.state.kp || 0) + REFERRAL_BONUS);
    saveState(id, u.state);
  }
  res.json({ credited: true, bonus: REFERRAL_BONUS });
});

// Hero render: ONE personalized photoreal render per player (cost guard).
// Reuses the existing render if the player re-requests the same style.
app.post('/api/render', auth, async (req, res) => {
  const styleId = String(req.body?.styleId || '').replace(/[^a-z]/g, '');
  if (!styleId) return res.status(400).json({ error: 'styleId required' });
  const u = getUser(req.uid);
  if (u.heroRender && u.heroRender.styleId === styleId) {
    return res.json({ ...u.heroRender, reused: true });
  }
  try {
    const out = await renderHero({ styleId });
    u.heroRender = { styleId, imageUrl: out.imageUrl, mock: !!out.mock };
    saveState(req.uid, u.state || {});
    res.json(u.heroRender);
  } catch (e) {
    res.status(502).json({ error: 'render failed', detail: e.message });
  }
});

app.get('/api/stats', (req, res) => res.json(stats()));

app.listen(PORT, () => console.log(`Moy Dvor server on :${PORT} (bot ${BOT_TOKEN ? 'auth ON' : 'DEV mode, no auth'})`));
