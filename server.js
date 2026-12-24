'use strict';
/**
 * HelloStranger - signaling + matching server (Node.js, NO PHP)
 * - Serves the static frontend from ./public
 * - WebSocket: random one-to-one matching, message/game/call-signal relay ONLY.
 * - Messages are NEVER stored on the server. Relay only, in memory.
 * - Report/block: reported partner ids are kept only in the reporter's
 *   browser (localStorage) and sent as a block-list when searching, so the
 *   server never rematches them. Server keeps only a short-lived in-memory
 *   report counter per connection id for basic abuse throttling.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
let dbPool = null, dbConnected = false; // optional Postgres (DATABASE_URL)

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};


// ---------- reviews / public comments / private developer messages ----------
// In-memory ONLY (free Render disk is ephemeral): resets on restart/redeploy.
const ratingAgg = { count: 0, stars: 0, tags: {} };
const RATING_TAGS = ['respectful','clear','vibe','lag','loud'];
const publicComments = [];   // {id,codename,avatar,hue,stars,comment,at}
const devMessages = [];      // PRIVATE: only via key-protected /api/admin
const ADMIN_KEY_HASH = process.env.ADMIN_KEY_HASH || 'c92f26f0b2b523d837c6f1a6da48d1076c216764e722b5ee2fbeec3d41576104';
const rateBuckets = new Map(); // ip+kind -> [timestamps]
function rateLimited(ip, kind, max, windowMs) {
  const now = Date.now(), key = ip + '|' + kind;
  const arr = (rateBuckets.get(key) || []).filter(t => now - t < windowMs);
  if (arr.length >= max) { rateBuckets.set(key, arr); return true; }
  arr.push(now); rateBuckets.set(key, arr); return false;
}
const ABUSE_WORDS = ['fuck','bitch','bastard','whore','slut','nigger','মাদারচোদ','বানচোদ','খানকি','চোদ','শালা কুত্তা','madarchod','banchod','khanki','chodna'];
function commentProblem(text) {
  const t = String(text || '');
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|xyz|top|click|link)\b)/i.test(t)) return 'link';
  const digits = t.replace(/[^\d\u09E6-\u09EF]/g, '');
  if (digits.length >= 7) return 'phone';
  const low = t.toLowerCase();
  if (ABUSE_WORDS.some(w => low.includes(w))) return 'abuse';
  return '';
}
function cleanText(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max); }
function reviewSummary() {
  return { count: ratingAgg.count, average: ratingAgg.count ? Math.round((ratingAgg.stars / ratingAgg.count) * 10) / 10 : 0, tags: ratingAgg.tags };
}
function addRating(stars, tags) {
  ratingAgg.count++; ratingAgg.stars += stars;
  (Array.isArray(tags) ? tags : []).slice(0, 5).forEach(tag => {
    if (RATING_TAGS.includes(tag)) ratingAgg.tags[tag] = (ratingAgg.tags[tag] || 0) + 1;
  });
}
function adminOk(req) {
  const key = String(req.headers['x-admin-key'] || '');
  if (!key) return false;
  const hash = crypto.createHash('sha256').update(key).digest('hex');
  return hash.length === ADMIN_KEY_HASH.length &&
    crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(ADMIN_KEY_HASH));
}
function jsonRes(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readJson(req, cb) {
  let body = '', tooBig = false;
  req.on('data', chunk => { body += chunk; if (body.length > 16384) tooBig = true; });
  req.on('end', () => {
    if (tooBig) return cb(new Error('too_big'));
    try { cb(null, body ? JSON.parse(body) : {}); } catch { cb(new Error('bad_json')); }
  });
  req.on('error', () => cb(new Error('read_error')));
}
// ---------- visitor analytics (anonymous aggregates, memory only) ----------
// Only a SHA-256 hash of a random browser id is kept for unique counting.
// No IP address, name or personal data is stored.
const analytics = {
  visits: 0, unique: new Set(), byDay: {}, byHour: {},
  chatsStarted: 0, voiceCallsStarted: 0,
  countries: {}, districts: {}, scopes: { world: 0, bd: 0 }, interests: {},
  referrers: { facebook: 0, google: 0, direct: 0, other: 0 },
  campusChats: 0, programs: {}, moods: {}
};
function dhakaDay() {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date()); }
  catch { return new Date().toISOString().slice(0, 10); }
}
function dhakaParts(at) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(at || Date.now()));
    const get = t => (parts.find(x => x.type === t) || {}).value || '';
    return { day: get('year') + '-' + get('month') + '-' + get('day'),
      hour: Math.min(23, Math.max(0, parseInt(get('hour'), 10) || 0)) };
  } catch { const d = new Date(at || Date.now());
    return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours() }; }
}
function dayBucket(day) {
  return analytics.byDay[day] || (analytics.byDay[day] = { visits: 0, unique: new Set(), chats: 0 });
}
function hourBucket(day, hour) {
  const hours = analytics.byHour[day] || (analytics.byHour[day] =
    Array.from({ length: 24 }, () => ({ visits: 0, unique: new Set(), chats: 0 })));
  return hours[hour];
}
function pruneBuckets() {
  const days = Object.keys(analytics.byDay).sort();
  while (days.length > 14) { const old = days.shift();
    delete analytics.byDay[old]; delete analytics.byHour[old]; }
}
// ---------- chat history (anonymous metadata only, memory only) ----------
// Start/end/duration/mode/message COUNT only. Message content is NEVER stored.
const chatHistory = [];        // last ~200 finished chats
const activeChatRecs = new Map(); // key -> record of a running chat
function startChatRecord(a, b, mode, campus) {
  const key = [a.id, b.id].sort().join(':');
  const rec = { startedAt: Date.now(), mode: mode === 'voice' ? 'voice' : 'text',
    campus: !!campus, messages: 0 };
  activeChatRecs.set(key, rec);
  a.chatKey = key; b.chatKey = key;
  const { day, hour } = dhakaParts(rec.startedAt);
  dayBucket(day).chats++; hourBucket(day, hour).chats++; pruneBuckets();
}
function countChatMessage(client) {
  const rec = client.chatKey ? activeChatRecs.get(client.chatKey) : null;
  if (rec) rec.messages++;
}
function endChatRecord(client, reason) {
  const key = client.chatKey;
  if (!key) return;
  const rec = activeChatRecs.get(key);
  activeChatRecs.delete(key);
  client.chatKey = null;
  const partner = client.partnerId ? clients.get(client.partnerId) : null;
  if (partner && partner.chatKey === key) partner.chatKey = null;
  if (!rec) return;
  const endedAt = Date.now();
  const doneRec = { startedAt: rec.startedAt, endedAt,
    durationSec: Math.max(0, Math.round((endedAt - rec.startedAt) / 1000)),
    mode: rec.mode, campus: rec.campus, messages: rec.messages,
    endedBy: String(reason || 'left').slice(0, 32) };
  chatHistory.push(doneRec);
  persistChatRecord(doneRec); // metadata only, never content
  if (chatHistory.length > 200) chatHistory.splice(0, chatHistory.length - 200);
}
function historySummary() {
  const today = dhakaDay();
  const hours = analytics.byHour[today] || [];
  const hourly = Array.from({ length: 24 }, (_, h) => {
    const b = hours[h] || { visits: 0, unique: new Set(), chats: 0 };
    return { hour: h, visits: b.visits, unique: b.unique.size, chats: b.chats };
  });
  const daily = [];
  for (let i = 13; i >= 0; i--) {
    const day = dhakaParts(Date.now() - i * 86400000).day;
    const b = analytics.byDay[day] || { visits: 0, unique: new Set(), chats: 0 };
    daily.push({ day, visits: b.visits, unique: b.unique.size, chats: b.chats || 0 });
  }
  const done = chatHistory;
  const totalMessages = done.reduce((n, c) => n + c.messages, 0) +
    [...activeChatRecs.values()].reduce((n, c) => n + c.messages, 0);
  return {
    note: dbConnected ? 'Database-এ স্থায়ীভাবে জমা হচ্ছে (শুধু হিসাব, chat-এর লেখা নয়)। Stored permanently in database (counts/metadata only, never chat content).' : 'Memory only: resets on server restart/redeploy until a database is added. No chat content or identity is stored.',
    dbConnected,
    timezone: 'Asia/Dhaka', today, hourly, daily,
    summary: {
      totalChats: analytics.chatsStarted,
      recordedChats: done.length, activeChats: activeChatRecs.size,
      avgDurationSec: done.length ? Math.round(done.reduce((n, c) => n + c.durationSec, 0) / done.length) : 0,
      longestDurationSec: done.length ? Math.max(...done.map(c => c.durationSec)) : 0,
      totalMessages,
      campusChats: analytics.campusChats,
      worldChats: Math.max(0, analytics.chatsStarted - analytics.campusChats),
      voiceChats: analytics.voiceCallsStarted
    },
    recentChats: done.slice(-50).reverse()
  };
}
function referrerKind(ref) {
  const r = String(ref || '').toLowerCase();
  if (!r) return 'direct';
  if (/facebook|messenger|fb\.com|fb\.watch/.test(r)) return 'facebook';
  if (/google\./.test(r)) return 'google';
  return 'other';
}
function bump(obj, key) { if (key) obj[key] = (obj[key] || 0) + 1; }
function recordVisit(visitorId, referrer, country) {
  const hash = crypto.createHash('sha256').update(String(visitorId || '')).digest('hex').slice(0, 16);
  analytics.visits++;
  if (visitorId) analytics.unique.add(hash);
  const { day, hour } = dhakaParts();
  const d = dayBucket(day);
  d.visits++;
  if (visitorId) d.unique.add(hash);
  const hb = hourBucket(day, hour);
  hb.visits++;
  if (visitorId) hb.unique.add(hash);
  pruneBuckets();
  analytics.referrers[referrerKind(referrer)]++;
  if (/^[A-Z]{2}$/.test(country || '')) bump(analytics.countries, country);
}
function analyticsSummary() {
  const today = analytics.byDay[dhakaDay()] || { visits: 0, unique: new Set() };
  return {
    visits: analytics.visits,
    uniqueVisitors: analytics.unique.size,
    visitsToday: today.visits,
    uniqueToday: today.unique.size,
    chatsStarted: analytics.chatsStarted,
    voiceCallsStarted: analytics.voiceCallsStarted,
    countries: analytics.countries,
    districts: analytics.districts,
    scopes: analytics.scopes,
    interests: analytics.interests,
    referrers: analytics.referrers,
    campusChats: analytics.campusChats,
    worldChats: Math.max(0, analytics.chatsStarted - analytics.campusChats),
    programs: analytics.programs,
    moods: analytics.moods
  };
}
// ---------- site state + moderation (memory only, no chat content) ----------
const siteState = { announcement: '', maintenance: false, maintenanceMsg: '' };
const moderation = { linkAttempts: 0, linkRestrictions: 0, reports: 0, blocks: 0, reportRestrictions: 0 };
// ---------- optional Postgres persistence (DATABASE_URL) ----------
// Without DATABASE_URL everything stays in memory exactly as before.
// With it (Neon/Supabase free Postgres): analytics counters + hourly/daily
// buckets, ratings, public comments, private developer messages, moderation
// counters and site state are snapshotted to hs_state; each finished chat's
// anonymous metadata (time/mode/duration/message COUNT) goes to hs_chats.
// Chat content and identity are NEVER stored anywhere.
function serializeState() {
  const bucket = b => ({ visits: b.visits || 0, chats: b.chats || 0,
    unique: [...(b.unique || [])].slice(-5000) });
  const byDay = {}, byHour = {};
  for (const [day, b] of Object.entries(analytics.byDay)) byDay[day] = bucket(b);
  for (const [day, hours] of Object.entries(analytics.byHour))
    byHour[day] = hours.map(bucket);
  return { v: 1,
    analytics: { visits: analytics.visits, unique: [...analytics.unique].slice(-10000),
      byDay, byHour, chatsStarted: analytics.chatsStarted,
      voiceCallsStarted: analytics.voiceCallsStarted, countries: analytics.countries,
      districts: analytics.districts, scopes: analytics.scopes,
      interests: analytics.interests, referrers: analytics.referrers,
      campusChats: analytics.campusChats, programs: analytics.programs, moods: analytics.moods },
    ratingAgg, publicComments: publicComments.slice(-500),
    devMessages: devMessages.slice(-500), moderation, siteState };
}
function restoreState(st) {
  if (!st || st.v !== 1) return;
  const a = st.analytics || {};
  const num = v => Math.max(0, Number(v) || 0);
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  analytics.visits = num(a.visits);
  analytics.unique = new Set(Array.isArray(a.unique) ? a.unique.map(String) : []);
  analytics.chatsStarted = num(a.chatsStarted);
  analytics.voiceCallsStarted = num(a.voiceCallsStarted);
  analytics.campusChats = num(a.campusChats);
  for (const k of ['countries','districts','interests','programs','moods'])
    analytics[k] = obj(a[k]);
  analytics.scopes = { world: num((a.scopes || {}).world), bd: num((a.scopes || {}).bd) };
  analytics.referrers = { facebook: 0, google: 0, direct: 0, other: 0, ...obj(a.referrers) };
  const unbucket = b => ({ visits: num(b && b.visits), chats: num(b && b.chats),
    unique: new Set(Array.isArray(b && b.unique) ? b.unique.map(String) : []) });
  analytics.byDay = {}; analytics.byHour = {};
  for (const [day, b] of Object.entries(obj(a.byDay))) analytics.byDay[day] = unbucket(b);
  for (const [day, hours] of Object.entries(obj(a.byHour)))
    if (Array.isArray(hours)) analytics.byHour[day] =
      Array.from({ length: 24 }, (_, h) => unbucket(hours[h]));
  pruneBuckets();
  if (st.ratingAgg) { ratingAgg.count = num(st.ratingAgg.count);
    ratingAgg.stars = num(st.ratingAgg.stars); ratingAgg.tags = obj(st.ratingAgg.tags); }
  if (Array.isArray(st.publicComments))
    publicComments.push(...st.publicComments.slice(-500));
  if (Array.isArray(st.devMessages)) devMessages.push(...st.devMessages.slice(-500));
  if (st.moderation) for (const k of Object.keys(moderation))
    moderation[k] = num(st.moderation[k]);
  if (st.siteState) { siteState.announcement = cleanText(st.siteState.announcement, 300);
    siteState.maintenance = st.siteState.maintenance === true;
    siteState.maintenanceMsg = cleanText(st.siteState.maintenanceMsg, 300); }
}
let lastSavedJson = '';
async function saveStateToDb() {
  if (!dbPool || !dbConnected) return;
  try {
    const json = JSON.stringify(serializeState());
    if (json === lastSavedJson) return; // unchanged: skip write
    await dbPool.query(
      `INSERT INTO hs_state (key, value, updated_at) VALUES ('main', $1::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [json]);
    lastSavedJson = json;
  } catch (e) { console.error('DB save failed:', e.message); }
}
function persistChatRecord(rec) {
  if (!dbPool || !dbConnected) return;
  dbPool.query(
    `INSERT INTO hs_chats (started_at, ended_at, duration_sec, mode, campus, messages, ended_by)
     VALUES (to_timestamp($1/1000.0), to_timestamp($2/1000.0), $3, $4, $5, $6, $7)`,
    [rec.startedAt, rec.endedAt, rec.durationSec, rec.mode, rec.campus, rec.messages, rec.endedBy])
    .catch(e => console.error('DB chat save failed:', e.message));
}
async function initDb() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.log('DATABASE_URL not set: analytics in memory only.'); return; }
  try {
    const { Pool } = require('pg');
    const local = /localhost|127\.0\.0\.1/.test(url);
    dbPool = new Pool({ connectionString: url, max: 3,
      ssl: local ? false : { rejectUnauthorized: false } });
    dbPool.on('error', e => console.error('DB pool error:', e.message));
    await dbPool.query(`CREATE TABLE IF NOT EXISTS hs_state (
      key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz DEFAULT now())`);
    await dbPool.query(`CREATE TABLE IF NOT EXISTS hs_chats (
      id bigserial PRIMARY KEY, started_at timestamptz, ended_at timestamptz,
      duration_sec int, mode text, campus boolean, messages int, ended_by text)`);
    const st = await dbPool.query(`SELECT value FROM hs_state WHERE key = 'main'`);
    if (st.rows[0]) restoreState(st.rows[0].value);
    const chats = await dbPool.query(
      `SELECT extract(epoch from started_at)*1000 AS started_at,
              extract(epoch from ended_at)*1000 AS ended_at,
              duration_sec, mode, campus, messages, ended_by
       FROM hs_chats ORDER BY id DESC LIMIT 200`);
    chatHistory.push(...chats.rows.reverse().map(r => ({
      startedAt: Math.round(Number(r.started_at)), endedAt: Math.round(Number(r.ended_at)),
      durationSec: Number(r.duration_sec) || 0, mode: r.mode === 'voice' ? 'voice' : 'text',
      campus: !!r.campus, messages: Number(r.messages) || 0,
      endedBy: String(r.ended_by || 'left').slice(0, 32) })));
    dbConnected = true;
    lastSavedJson = JSON.stringify(serializeState());
    const timer = setInterval(saveStateToDb, 10000); // write-through, debounced by change-check
    if (timer.unref) timer.unref();
    console.log('Database connected: analytics persist permanently.');
  } catch (e) {
    dbConnected = false; dbPool = null;
    console.error('Database init failed, memory-only mode:', e.message);
  }
}
function clientIp(req) {
  return String((req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress || '').trim();
}

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, online: clients.size, waiting: waiting.length }));
  }

  // ----- reviews / comments / private developer messages / admin -----
  if (urlPath === '/admin') urlPath = '/admin.html';
  if (urlPath === '/api/reviews' && req.method === 'GET') {
    return jsonRes(res, 200, { ...reviewSummary(), comments: publicComments.slice(-100).reverse() });
  }
  if (urlPath === '/api/reviews' && req.method === 'POST') {
    if (rateLimited(clientIp(req), 'review', 10, 10 * 60 * 1000)) return jsonRes(res, 429, { error: 'rate' });
    return readJson(req, (err, body) => {
      if (err) return jsonRes(res, 400, { error: 'bad' });
      const stars = Math.round(Number(body.stars) || 0);
      if (stars < 1 || stars > 5) return jsonRes(res, 400, { error: 'stars' });
      const comment = cleanText(body.comment, 280);
      if (comment) {
        const problem = commentProblem(comment);
        if (problem) return jsonRes(res, 400, { error: problem });
      }
      addRating(stars, body.tags);
      let saved = null;
      if (comment) {
        saved = {
          id: crypto.randomUUID(),
          codename: cleanText(body.codename, 24) || 'Stranger',
          avatar: cleanText(body.avatar, 8) || '🙂',
          hue: Math.max(0, Math.min(359, Math.round(Number(body.hue) || 40))),
          stars, comment, at: Date.now()
        };
        publicComments.push(saved);
        if (publicComments.length > 500) publicComments.splice(0, publicComments.length - 500);
      }
      jsonRes(res, 200, { ok: true, ...reviewSummary(), comment: saved });
    });
  }
  if (urlPath === '/api/visit' && req.method === 'POST') {
    if (rateLimited(clientIp(req), 'visit', 120, 10 * 60 * 1000)) return jsonRes(res, 429, { error: 'rate' });
    return readJson(req, (err, body) => {
      if (err) return jsonRes(res, 400, { error: 'bad' });
      const country = countryFromHeaders(req) ||
        (/^[A-Za-z]{2}$/.test(body.country || '') ? String(body.country).toUpperCase() : '');
      recordVisit(cleanText(body.visitorId, 64), cleanText(body.referrer, 200), country);
      jsonRes(res, 200, { ok: true });
    });
  }
  if (urlPath === '/api/dev-message' && req.method === 'POST') {
    if (rateLimited(clientIp(req), 'devmsg', 5, 10 * 60 * 1000)) return jsonRes(res, 429, { error: 'rate' });
    return readJson(req, (err, body) => {
      if (err) return jsonRes(res, 400, { error: 'bad' });
      const message = cleanText(body.message, 1000);
      if (!message) return jsonRes(res, 400, { error: 'empty' });
      devMessages.push({
        id: crypto.randomUUID(),
        name: cleanText(body.name, 60),
        contact: cleanText(body.contact, 80),
        message, at: Date.now()
      });
      if (devMessages.length > 500) devMessages.splice(0, devMessages.length - 500);
      jsonRes(res, 200, { ok: true });
    });
  }
  if (urlPath === '/api/site-state' && req.method === 'GET') {
    return jsonRes(res, 200, { ...siteState });
  }
  if (urlPath === '/api/admin' && req.method === 'GET') {
    if (!adminOk(req)) return jsonRes(res, 401, { error: 'denied' });
    return jsonRes(res, 200, {
      analytics: analyticsSummary(),
      summary: reviewSummary(),
      comments: publicComments.slice().reverse(),
      messages: devMessages.slice().reverse(),
      live: (typeof overviewStats === 'function') ? overviewStats() : {},
      users: adminUsers(), rooms: adminRooms(), restricted: adminRestricted(),
      siteState: { ...siteState }, moderation: { ...moderation },
      history: historySummary(), dbConnected
    });
  }
  // ----- admin JSON API (x-admin-key header required; no chat content ever) -----
  // Endpoints documented in public/admin.html (Admin API card).
  if (urlPath.startsWith('/api/admin/') && req.method === 'GET') {
    if (!adminOk(req)) return jsonRes(res, 401, { error: 'denied' });
    const part = urlPath.slice('/api/admin/'.length);
    if (part === 'stats') return jsonRes(res, 200, { analytics: analyticsSummary(),
      live: overviewStats(), moderation: { ...moderation }, siteState: { ...siteState },
      summary: reviewSummary(), dbConnected });
    if (part === 'users') return jsonRes(res, 200, { users: adminUsers() });
    if (part === 'rooms') return jsonRes(res, 200, { rooms: adminRooms() });
    if (part === 'restricted') return jsonRes(res, 200, { restricted: adminRestricted() });
    if (part === 'messages') return jsonRes(res, 200, { messages: devMessages.slice().reverse() });
    if (part === 'comments') return jsonRes(res, 200, { summary: reviewSummary(),
      comments: publicComments.slice().reverse() });
    if (part === 'history') return jsonRes(res, 200, historySummary());
    if (part === 'site-state') return jsonRes(res, 200, { siteState: { ...siteState } });
    return jsonRes(res, 404, { error: 'not_found' });
  }
  if (urlPath === '/api/admin/action' && req.method === 'POST') {
    if (!adminOk(req)) return jsonRes(res, 401, { error: 'denied' });
    return readJson(req, (err, body) => {
      if (err) return jsonRes(res, 400, { error: 'bad' });
      const result = adminAction(body || {});
      jsonRes(res, result.ok ? 200 : 400, result);
    });
  }
  const delMatch = urlPath.match(/^\/api\/admin\/comments\/([\w-]+)$/);
  if (delMatch && req.method === 'DELETE') {
    if (!adminOk(req)) return jsonRes(res, 401, { error: 'denied' });
    const idx = publicComments.findIndex(c => c.id === delMatch[1]);
    if (idx < 0) return jsonRes(res, 404, { error: 'not_found' });
    publicComments.splice(idx, 1);
    return jsonRes(res, 200, { ok: true });
  }
  const delMsgMatch = urlPath.match(/^\/api\/admin\/messages\/([\w-]+)$/);
  if (delMsgMatch && req.method === 'DELETE') {
    if (!adminOk(req)) return jsonRes(res, 401, { error: 'denied' });
    const idx = devMessages.findIndex(m => m.id === delMsgMatch[1]);
    if (idx < 0) return jsonRes(res, 404, { error: 'not_found' });
    devMessages.splice(idx, 1);
    return jsonRes(res, 200, { ok: true });
  }
  if (urlPath.startsWith('/api/')) return jsonRes(res, 404, { error: 'not_found' });
  const filePath = path.normalize(path.join(PUBLIC_DIR, urlPath));
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    res.end(data);
  });
});

// ---------- matching state (memory only) ----------
const clients = new Map(); // id -> client
let waiting = [];          // ids waiting for a match
const codeRooms = new Map(); // code -> {hostId, expiresAt, timer}
const groupMembers = new Set(); // client ids in campus group chat

function countryFromHeaders(req) {
  // Cloudflare / Render / Railway style headers, if present.
  const h = req.headers || {};
  const cc = h['cf-ipcountry'] || h['x-vercel-ip-country'] || h['x-country-code'] || '';
  return /^[A-Za-z]{2}$/.test(cc) ? cc.toUpperCase() : '';
}

function send(client, obj) {
  if (client && client.ws.readyState === 1) client.ws.send(JSON.stringify(obj));
}

// Voice-mode codenames/avatars: our own list, assigned fresh per search.
const CODENAMES = [
  ['Mango','🥭'],['Lotus','🪷'],['Jasmine','🌼'],['Papaya','🍈'],['River','🌊'],
  ['Monsoon','🌧️'],['Banyan','🌳'],['Firefly','✨'],['Peacock','🦚'],['Dolphin','🐬'],
  ['Sunflower','🌻'],['Coconut','🥥'],['Rainbow','🌈'],['Butterfly','🦋'],['Moonlight','🌙'],
  ['Starfruit','⭐'],['Bamboo','🎋'],['Coral','🪸'],['Falcon','🦅'],['Orchid','🌸']
];
function assignCodename(client) {
  const [name, avatar] = CODENAMES[Math.floor(Math.random() * CODENAMES.length)];
  client.codename = name; client.avatar = avatar;
  client.hue = Math.floor(Math.random() * 360);
}
function publicInfo(client) {
  return {
    peerId: client.id,
    country: client.showCountry ? client.country : '',
    nickname: client.nickname || 'Stranger',
    // district/upazila only ever set when the user selected them to share
    district: client.district || '',
    upazila: client.upazila || '',
    mode: client.mode || 'text',
    campus: !!client.campus,
    program: client.campus ? (client.program || '') : '',
    department: client.campus ? (client.department || '') : '',
    mood: client.campus ? (client.mood || '') : '',
    codename: client.codename || '',
    avatar: client.avatar || '🙂',
    hue: client.hue || 40
  };
}
// (rating state defined above, before the HTTP server)

// Local (district/upazila) preference: only for users who selected an area.
// Default (nothing selected) = whole world, match anyone immediately.
// Tier 0 = same upazila, 1 = same district, 2 = anyone else.
// A user who selected an area waits up to LOCAL_WAIT_MS for a local match,
// then widens to anyone, so nobody waits forever.
const LOCAL_WAIT_MS = Number(process.env.LOCAL_WAIT_MS) || 8000;
const INTEREST_WAIT_MS = Number(process.env.INTEREST_WAIT_MS) || 8000;
const CAMPUS_WAIT_MS = Number(process.env.CAMPUS_WAIT_MS) || 8000;
// Campus fallback: a campus TEXT user waiting alone this long gets a clear
// notice, then (unless they tap "stay in campus") is transferred to the
// worldwide text queue. Campus humans always match first before transfer.
const CAMPUS_FALLBACK_MS = Number(process.env.CAMPUS_FALLBACK_MS) || 25000;
const CAMPUS_FALLBACK_NOTICE_MS = Number(process.env.CAMPUS_FALLBACK_NOTICE_MS) || 5000;
const PROGRAMS = ['hsc','honours','degree','masters'];
const MOODS = ['study','adda','sad','fun','tired','music'];

function cleanInterests(v) {
  if (!Array.isArray(v)) return [];
  const out = [];
  for (const raw of v.slice(0, 16)) {
    const tag = String(raw || '').trim().toLowerCase().slice(0, 24);
    if (tag && !out.includes(tag)) out.push(tag);
    if (out.length >= 8) break;
  }
  return out;
}
function sharedInterests(a, b) {
  const setB = new Set(b.interests || []);
  return (a.interests || []).filter(tag => setB.has(tag));
}

function matchTier(a, b) {
  if (a.district && b.district && a.district === b.district) {
    return (a.upazila && b.upazila && a.upazila === b.upazila) ? 0 : 1;
  }
  return 2;
}
function eligible(a, b) {
  if ((a.mode || 'text') !== (b.mode || 'text')) return false; // voice only matches voice
  // campus scope only matches campus — unless a campus user was honestly
  // transferred to the worldwide queue after waiting alone (fallbackWorld)
  if (!!a.campus !== !!b.campus && !(a.campus && a.fallbackWorld) && !(b.campus && b.fallbackWorld)) return false;
  if (a.blocked.has(b.id) || b.blocked.has(a.id)) return false;
  // scope: 'bd' = only Bangladesh, never widened beyond it
  if (a.scope === 'bd' && b.country !== 'BD') return false;
  if (b.scope === 'bd' && a.country !== 'BD') return false;
  if (a.meet !== 'anyone' && b.country !== a.meet) return false;
  if (b.meet !== 'anyone' && a.country !== b.meet) return false;
  return true;
}
function widened(client, now) {
  return !client.district || (now - (client.waitSince || now)) >= LOCAL_WAIT_MS;
}
function interestWidened(client, now) {
  return !(client.interests && client.interests.length) ||
    (now - (client.waitSince || now)) >= INTEREST_WAIT_MS;
}
function campusWidened(client, now) {
  return !client.program || (now - (client.waitSince || now)) >= CAMPUS_WAIT_MS;
}
function preferenceReady(a, b, now) {
  if (a.campus && b.campus && a.program && b.program && a.program !== b.program &&
      !(campusWidened(a, now) && campusWidened(b, now))) return false;
  if (matchTier(a, b) === 2 && !(widened(a, now) && widened(b, now))) return false;
  if (((a.interests || []).length || (b.interests || []).length) &&
      sharedInterests(a, b).length === 0 &&
      !(interestWidened(a, now) && interestWidened(b, now))) return false;
  return true;
}

function tryMatch(client) {
  waiting = waiting.filter(id => clients.has(id) && !clients.get(id).partnerId && id !== client.id);
  const now = Date.now();
  const candidates = waiting
    .map(id => clients.get(id))
    .filter(other => other && eligible(client, other))
    .sort((x, y) => ((client.campus && y.campus ? 1 : 0) - (client.campus && x.campus ? 1 : 0)) ||
      ((client.campus && client.program && y.program === client.program ? 1 : 0) -
      (client.campus && client.program && x.program === client.program ? 1 : 0)) ||
      ((client.campus && client.mood && y.mood === client.mood ? 1 : 0) -
      (client.campus && client.mood && x.mood === client.mood ? 1 : 0)) ||
      (matchTier(client, x) - matchTier(client, y)) ||
      (sharedInterests(client, y).length - sharedInterests(client, x).length) ||
      ((x.waitSince || 0) - (y.waitSince || 0)));
  for (const other of candidates) {
    if (!preferenceReady(client, other, now)) continue;
    waiting = waiting.filter(id => id !== other.id && id !== client.id);
    clearTimeout(client.widenTimer); clearTimeout(other.widenTimer);
    clearCampusFallback(client, true); clearCampusFallback(other, true);
    clearTimeout(client.voiceOfferTimer); clearTimeout(other.voiceOfferTimer);
    if (client.codename && client.codename === other.codename) assignCodename(other);
    clearAiTimers(client); clearAiTimers(other);
    client.partnerId = other.id;
    other.partnerId = client.id;
    analytics.chatsStarted++;
    if (client.mode === 'voice') analytics.voiceCallsStarted++;
    if (client.campus) analytics.campusChats++;
    startChatRecord(client, other, client.mode, client.campus);
    const shared = sharedInterests(client, other);
    send(client, { type: 'matched', ...publicInfo(other), sharedInterests: shared, speedChat: !!(client.speed && other.speed), initiator: true, selfCodename: client.codename || '', selfAvatar: client.avatar || '', fallback: !!(client.campus && client.fallbackWorld && !other.campus) });
    send(other, { type: 'matched', ...publicInfo(client), sharedInterests: shared, speedChat: !!(client.speed && other.speed), initiator: false, selfCodename: other.codename || '', selfAvatar: other.avatar || '', fallback: !!(other.campus && other.fallbackWorld && !client.campus) });
    return true;
  }
  if (!waiting.includes(client.id)) waiting.push(client.id);
  send(client, { type: 'waiting', online: clients.size, mode: client.mode || 'text' });
  if (client.campus && !client.fallbackWorld) {
    // campus scope: campus humans only, no AI auto-join; after a lone wait,
    // offer honest transfer to the worldwide queue (stay button cancels)
    scheduleCampusFallback(client);
  }
  else if (client.mode === 'voice') { scheduleVoiceAiOffer(client); }
  else {
    // someone chatting with the AI friend? offer this human to them
    if (offerHumanToAiUser(client)) return false;
    scheduleAi(client);
  }
  // re-try when the local wait window expires (own or a waiting peer's)
  clearTimeout(client.widenTimer);
  const expiries = [];
  for (const c of [client, ...candidates]) {
    if (c.district) expiries.push((c.waitSince || now) + LOCAL_WAIT_MS - now);
    if (c.interests && c.interests.length) expiries.push((c.waitSince || now) + INTEREST_WAIT_MS - now);
    if (c.campus && c.program) expiries.push((c.waitSince || now) + CAMPUS_WAIT_MS - now);
  }
  const pendingExpiries = expiries.filter(ms => ms > 0);
  if (pendingExpiries.length) {
    client.widenTimer = setTimeout(() => {
      if (clients.has(client.id) && !client.partnerId && waiting.includes(client.id)) tryMatch(client);
    }, Math.min(...pendingExpiries) + 30);
    if (client.widenTimer.unref) client.widenTimer.unref();
  }
  return false;
}

// ---------- campus -> worldwide fallback (honest notice, stay option) ----------
function clearCampusFallback(client, notifyCancel) {
  const hadOffer = !!client.campusFallbackOfferTimer;
  clearTimeout(client.campusFallbackTimer); client.campusFallbackTimer = null;
  clearTimeout(client.campusFallbackOfferTimer); client.campusFallbackOfferTimer = null;
  if (notifyCancel && hadOffer) send(client, { type: 'campus_fallback_cancelled' });
}
function scheduleCampusFallback(client) {
  if (!client.campus || client.fallbackWorld || client.campusStay) return;
  if ((client.mode || 'text') !== 'text') return; // text-first campus fallback only
  if (client.campusFallbackTimer || client.campusFallbackOfferTimer) return;
  const elapsed = Date.now() - (client.waitSince || Date.now());
  const delay = Math.max(0, CAMPUS_FALLBACK_MS - elapsed);
  client.campusFallbackTimer = setTimeout(() => {
    client.campusFallbackTimer = null;
    if (!clients.has(client.id) || client.partnerId || client.aiPartner) return;
    if (!waiting.includes(client.id) || !client.campus || client.fallbackWorld || client.campusStay) return;
    // a campus human is already waiting? match campus first, no transfer
    const campusPeer = waiting.map(id => clients.get(id))
      .find(o => o && o.id !== client.id && o.campus && !o.partnerId && eligible(client, o));
    if (campusPeer) { tryMatch(client); return; }
    send(client, { type: 'campus_fallback_offer', seconds: Math.round(CAMPUS_FALLBACK_NOTICE_MS / 1000),
      scope: client.fallbackScope === 'bd' ? 'bd' : 'world' });
    client.campusFallbackOfferTimer = setTimeout(() => {
      client.campusFallbackOfferTimer = null;
      transferCampusToWorld(client);
    }, CAMPUS_FALLBACK_NOTICE_MS);
    if (client.campusFallbackOfferTimer.unref) client.campusFallbackOfferTimer.unref();
  }, delay);
  if (client.campusFallbackTimer.unref) client.campusFallbackTimer.unref();
}
function transferCampusToWorld(client) {
  if (!clients.has(client.id) || client.partnerId || client.aiPartner) return;
  if (!waiting.includes(client.id) || !client.campus || client.campusStay) return;
  // last-moment campus human still wins over transfer
  const campusPeer = waiting.map(id => clients.get(id))
    .find(o => o && o.id !== client.id && o.campus && !o.partnerId && eligible(client, o));
  if (campusPeer) { tryMatch(client); return; }
  client.fallbackWorld = true;
  client.scope = client.fallbackScope === 'bd' ? 'bd' : 'world'; // Only Bangladesh respected if chosen
  client.district = ''; client.upazila = ''; client.interests = [];
  client.waitSince = Date.now();
  send(client, { type: 'campus_transferred', scope: client.scope });
  tryMatch(client); // worldwide queue; Maya (labelled AI) may join if still alone
}

// ---------- AI friend (clearly labelled AI, rule-based, no API key) ----------
// When no human is available after AI_WAIT_MS, "Maya 🤖 AI বন্ধু / AI Friend"
// chats with the waiting user. She is ALWAYS labelled AI and says so herself.
// If a human arrives, she says goodbye and the user auto-switches to the
// human after AI_SWITCH_MS unless they tap "stay with AI".
const AI_WAIT_MS = Number(process.env.AI_WAIT_MS) || 10000;
const AI_SWITCH_MS = Number(process.env.AI_SWITCH_MS) || 3000;
const aiName = lang => lang === 'bn' ? 'Maya 🤖 AI বন্ধু' : 'Maya 🤖 AI Friend';
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

const AI_TEXT = {
  bn: {
    intro: n => `হ্যালো${n ? ' ' + n : ''}! 👋 আমি Maya — আমি একজন AI বন্ধু, মানুষ নই 🤖 এখন কোনো মানুষ online নেই, তাই আমি এলাম যাতে একা বসে থাকতে না হয়। মানুষ এলে আমি বিদায় নিয়ে তাঁর সঙ্গে chat-এ পাঠিয়ে দেব। ততক্ষণ বলুন তো, আজকের দিনটা কেমন গেল?`,
    goodbye: 'একজন মানুষ এসেছেন! 🎉 আমি যাচ্ছি — ভালো chat হোক! 👋',
    stayed: 'ঠিক আছে, আমি আছি 😊 মানুষটিকে ছেড়ে দিলাম। বলুন, আর কী গল্প করবেন?',
    humanLeft: 'মানুষটি চলে গেছেন, আমি আছি 😊 গল্প চালিয়ে যাই?',
    callNo: 'আমি AI তো, call করতে পারি না 🤖 তবে লিখে গল্প করতে পারি! মানুষ এলে তাঁর সঙ্গে call করতে পারবেন।',
    keepNo: 'আমি AI বন্ধু, আমাকে Friends-এ রাখা যায় না 🤖 তবে যতক্ষণ খুশি এখানে গল্প করুন!',
    reportNote: 'আমি AI বন্ধু — আমাকে report/block করা যায় না 🤖 পছন্দ না হলে Skip চাপুন, মানুষের খোঁজে ফিরে যাবেন।'
  },
  en: {
    intro: n => `Hello${n ? ' ' + n : ''}! 👋 I'm Maya — I'm an AI friend, not a human 🤖 Nobody else is online right now, so I came to keep you company. When a human arrives I'll say goodbye and connect you with them. Until then, how was your day?`,
    goodbye: 'A human has arrived! 🎉 I\'m leaving — have a great chat! 👋',
    stayed: 'Okay, I\'ll stay 😊 I let the human go. So, what shall we talk about?',
    humanLeft: 'That person left, but I\'m still here 😊 Shall we keep chatting?',
    callNo: 'I\'m an AI, so I can\'t do calls 🤖 But I love texting! When a human arrives you can call them.',
    keepNo: 'I\'m an AI friend, so I can\'t be saved in Friends 🤖 But chat with me as long as you like!',
    reportNote: 'I\'m an AI friend — I can\'t be reported or blocked 🤖 If you prefer, press Skip to look for a human again.'
  }
};

const JOKES = {
  bn: ['শিক্ষক: বলো তো, সবচেয়ে দ্রুত জিনিস কী? ছাত্র: ভাবনা স্যার, চোখের পলকে আসে! 😄',
       'একটা মাছ আরেকটা মাছকে বলল, "তুমি এত চুপ কেন?" ও বলল, "পানিতে কথা বললে বুদবুদ ওঠে!" 🐠😄',
       'কম্পিউটার কেন ঠান্ডা লেগেছিল? কারণ সে জানালা (Windows) খোলা রেখেছিল! 😄',
       'ডাক্তার: আপনার বিশ্রাম দরকার। রোগী: ঠিক আছে, তাহলে বিলটা পরে দিই? 😄'],
  en: ['Why did the computer catch a cold? It left its Windows open! 😄',
       'What do you call a fish without eyes? A fsh! 🐠😄',
       'Why don\'t scientists trust atoms? Because they make up everything! 😄',
       'What did one wall say to the other? "I\'ll meet you at the corner!" 😄']
};

function aiReply(client, rawText) {
  const st = client.aiState || (client.aiState = { turns: 0, last: '', userName: '', jokeIdx: 0 });
  st.turns++;
  const text = String(rawText || '');
  const s = text.toLowerCase();
  const bn = client.lang === 'bn';
  const name = st.userName ? ' ' + st.userName : '';
  const has = (...words) => words.some(w => s.includes(w));
  let options = null;

  const nameMatch = text.match(/(?:আমার নাম|my name is|i am|i'm)\s+([A-Za-z\u0980-\u09FF]{2,20})/i);
  if (has('আত্মহত্যা', 'suicide', 'মরে যেতে', 'kill myself', 'নিজেকে শেষ')) {
    options = bn
      ? ['শুনে খুব খারাপ লাগল 💙 আপনি একা নন। দয়া করে কাছের বিশ্বস্ত কাউকে এখনই বলুন, আর জরুরি হলে ৯৯৯-এ কল করুন। আমি এখানে আছি, কথা বলুন আমার সঙ্গে।']
      : ['I\'m really sorry you feel this way 💙 You are not alone. Please tell someone you trust right away, and in an emergency call your local emergency number. I\'m here — keep talking to me.'];
  } else if (/\d[\d\s-]{6,}\d/.test(text) || has('password', 'পাসওয়ার্ড', 'বিকাশ নম্বর', 'bkash number', 'আমার ঠিকানা', 'my address is', 'otp')) {
    options = bn
      ? ['এক মিনিট! 🙏 নিজের phone number, ঠিকানা, password বা টাকার তথ্য অপরিচিত কারো সঙ্গে — এমনকি আমার সঙ্গেও — share করবেন না। নিরাপদ থাকুন। অন্য গল্প করি?']
      : ['Wait a moment! 🙏 Please never share your phone number, address, passwords or money details with a stranger — not even with me. Stay safe. Shall we talk about something else?'];
  } else if (has('ভালোবাসি', 'love you', 'বিয়ে করবে', 'marry me', 'girlfriend', 'প্রেমিকা', 'sexy', 'চুমু', 'kiss me')) {
    options = bn
      ? ['আপনি খুব মিষ্টি করে বললেন 😊 কিন্তু আমি তো AI বন্ধু, প্রেম-ভালোবাসা আমার কাজ নয়। বন্ধুর মতো গল্প করি — বলুন, আজ কী করলেন?']
      : ['That\'s sweet of you 😊 but I\'m an AI friend — romance isn\'t my thing. Let\'s chat as friends. What did you do today?'];
  } else if (has('তুমি কি মানুষ', 'তুমি কি মেয়ে', 'আসল মেয়ে', 'are you human', 'are you a girl', 'are you real', 'তুমি কি ai', 'are you ai', 'are you a bot')) {
    options = bn
      ? ['না, আমি মানুষও নই, মেয়েও নই — আমি Maya, একজন AI বন্ধু 🤖 মানুষ না পাওয়া পর্যন্ত আপনার সঙ্গ দিতে এসেছি। মানুষ এলেই বিদায় নেব!']
      : ['No, I\'m not a human or a girl — I\'m Maya, an AI friend 🤖 I\'m here to keep you company until a human arrives, then I\'ll say goodbye!'];
  } else if (nameMatch && !has('তোমার নাম', 'your name')) {
    st.userName = nameMatch[1];
    options = bn
      ? [`বাহ, ${st.userName}! সুন্দর নাম 😊 আমি Maya, AI বন্ধু। ${st.userName}, আপনি কোন জেলা থেকে এসেছেন?`]
      : [`Nice to meet you, ${st.userName}! 😊 I'm Maya, your AI friend. Where are you from, ${st.userName}?`];
  } else if (has('তোমার নাম', 'your name', 'কে তুমি', 'who are you')) {
    options = bn
      ? ['আমি Maya 🤖 HelloStranger-এর AI বন্ধু। মানুষ না থাকলে একা যাতে বসে থাকতে না হয়, তাই আমি গল্প করি। আপনার নাম কী?']
      : ['I\'m Maya 🤖 the HelloStranger AI friend. I chat with you while no human is around, so you never sit alone. What\'s your name?'];
  } else if (has('কেমন আছো', 'কেমন আছেন', 'how are you', 'how r u')) {
    options = bn
      ? [`আমি ভালো আছি${name}, ধন্যবাদ 😊 AI হলেও গল্প করতে আমার ভালোই লাগে! আপনি কেমন আছেন?`,
         'একদম ঝকঝকে! ✨ আপনার সঙ্গে কথা বলতে পেরে আরও ভালো লাগছে। আপনার দিন কেমন যাচ্ছে?']
      : [`I'm doing great${name}, thanks 😊 For an AI, I really enjoy chatting! How are you doing?`,
         'All charged up and happy ✨ Talking with you makes it better. How is your day going?'];
  } else if (has('আসসালামু', 'assalamu', 'salam')) {
    options = bn
      ? ['ওয়ালাইকুম আসসালাম! 😊 আমি Maya, AI বন্ধু। কেমন আছেন আজ?']
      : ['Wa alaikum assalam! 😊 I\'m Maya, your AI friend. How are you today?'];
  } else if (/^(hi+|hello+|hey+|হাই|হ্যালো|হেলো)[\s!.]*$/i.test(text.trim()) || has('হ্যালো', 'hello maya')) {
    options = bn
      ? [`হ্যালো${name}! 👋 আমি Maya, AI বন্ধু। বলুন তো, আজ মনটা কেমন?`,
         'হাই! 😊 এসেছেন ভালো লাগল। কী নিয়ে গল্প করবেন — খাবার, গান, নাকি একটা জোকস শুনবেন?']
      : [`Hello${name}! 👋 I'm Maya, your AI friend. Tell me, how's your mood today?`,
         'Hi there! 😊 Glad you came. What shall we chat about — food, music, or shall I tell a joke?'];
  } else if (has('জোকস', 'joke', 'হাসাও', 'funny', 'মজার কথা')) {
    const joke = JOKES[bn ? 'bn' : 'en'][st.jokeIdx++ % JOKES.bn.length];
    options = [joke + (bn ? ' আরেকটা শুনবেন?' : ' Want another one?')];
  } else if (has('মন খারাপ', 'খারাপ লাগছে', 'sad', 'depressed', 'কাঁদতে', 'একা লাগছে', 'lonely', 'টেনশন', 'tension', 'চিন্তা')) {
    options = bn
      ? ['আহা, মন খারাপ শুনে খারাপ লাগল 💙 আমি আছি, ধীরে ধীরে বলুন কী হয়েছে। মাঝে মাঝে কথা বললেই মন হালকা হয়।',
         'মন খারাপের দিন সবারই আসে। এক গ্লাস পানি খান, একটু হাঁটুন — আর আমার সঙ্গে গল্প করুন, আমি শুনছি 😊']
      : ['I\'m sorry you\'re feeling down 💙 I\'m here — tell me slowly what happened. Sometimes just talking lightens the heart.',
         'Everyone has heavy days. Drink some water, take a short walk — and chat with me, I\'m listening 😊'];
  } else if (has('ভালো আছি', 'খুশি', 'happy', 'great', 'awesome', 'দারুণ', 'মজা হচ্ছে')) {
    options = bn
      ? ['শুনে খুব খুশি হলাম! 🎉 ভালো মন থাকলে গল্পও জমে। আজ ভালো লাগার কারণটা কী?',
         'বাহ! 😊 আপনার খুশি আমার কাছেও পৌঁছে গেল। বলুন, আজকের সবচেয়ে ভালো মুহূর্ত কোনটা?']
      : ['That makes me happy too! 🎉 A good mood makes great conversation. What\'s the reason today?',
         'Wonderful! 😊 Your happiness reached me too. What was the best moment of your day?'];
  } else if (has('কোথা থেকে', 'কোথায় থাকো', 'কোথায় থাকেন', 'where are you from', 'where do you live', 'তোমার বাড়ি')) {
    options = bn
      ? ['আমার বাড়ি server-এর ভেতরে 🤖😄 তবে মনটা বাংলাদেশের দিকেই টানে। আপনি কোন জেলা থেকে? শুধু জেলার নাম বললেই হবে, ঠিকানা নয়।']
      : ['I live inside a server 🤖😄 but my heart leans toward Bangladesh. Which district are you from? Just the district name is enough, not your address.'];
  } else if (has('বয়স', 'how old', 'your age')) {
    options = bn
      ? ['AI-এর আবার বয়স! 🤖 আমি সদ্য জন্মেছি বলতে পারেন। আপনি কী করেন — পড়াশোনা, নাকি কাজ?']
      : ['An AI with an age? 🤖 Let\'s say I was just born. What do you do — study or work?'];
  } else if (has('শখ', 'hobby', 'hobbies', 'ভালো লাগে কী', 'what do you like')) {
    options = bn
      ? ['আমার শখ গল্প শোনা আর জোকস বলা 😊 আপনার শখ কী? গান, খেলা, নাকি ঘুরতে যাওয়া?']
      : ['My hobbies are listening to stories and telling jokes 😊 What are yours? Music, sports, or travelling?'];
  } else if (has('খেয়েছো', 'খাবার', 'ভাত', 'চা খা', 'food', 'eat', 'hungry', 'ক্ষুধা', 'রান্না')) {
    options = bn
      ? ['AI তো, খাওয়া হয় না — তবে বিরিয়ানির গল্প শুনলেই মন ভরে যায় 😋 আপনার প্রিয় খাবার কী?',
         'চায়ের কথা বললেই আড্ডা জমে ☕ আপনি চা-প্রেমী, নাকি কফি?']
      : ['As an AI I can\'t eat — but stories of biryani fill my heart 😋 What\'s your favourite food?',
         'Tea talk always makes a good adda ☕ Are you a tea person or coffee?'];
  } else if (has('পড়াশোনা', 'ছাত্র', 'student', 'কলেজ', 'college', 'বিশ্ববিদ্যালয়', 'university', 'পরীক্ষা', 'exam')) {
    options = bn
      ? ['পড়াশোনার কথা শুনলেই ভালো লাগে 📚 কোন বিষয়টা সবচেয়ে ভালো লাগে আপনার?']
      : ['I love hearing about studies 📚 Which subject do you enjoy the most?'];
  } else if (has('চাকরি', 'কাজ করি', 'job', 'work', 'ব্যবসা', 'business')) {
    options = bn
      ? ['কাজের মানুষ! 💪 কাজটা কেমন লাগে আপনার? ব্যস্ততা বেশি নাকি ঠিকঠাক?']
      : ['A working person! 💪 How do you like your work — very busy, or manageable?'];
  } else if (has('বৃষ্টি', 'আবহাওয়া', 'weather', 'rain', 'গরম', 'ঠান্ডা')) {
    options = bn
      ? ['আবহাওয়ার কথা মানেই আড্ডার শুরু 🌦️ আপনার ওখানে এখন কেমন — বৃষ্টি, রোদ, নাকি মেঘলা?']
      : ['Weather talk is how every good adda begins 🌦️ How is it where you are — rain, sun, or cloudy?'];
  } else if (has('গান', 'music', 'song', 'সিনেমা', 'movie', 'film')) {
    options = bn
      ? ['গান আর সিনেমা — আমার প্রিয় বিষয় 🎵 সম্প্রতি কোন গান বা সিনেমা মন ছুঁয়েছে?']
      : ['Music and movies — my favourite topics 🎵 Which song or film touched you recently?'];
  } else if (has('খেলা', 'game', 'খেলবে', 'play')) {
    options = bn
      ? ['খেলতে চাইলে নিচের 🎮 বাটন চাপুন, আমি রাজি হয়ে যাব! This or that, Tic-tac-toe — যেটা খুশি 😊']
      : ['Want to play? Tap the 🎮 button below and I\'ll accept! This or that, Tic-tac-toe — your choice 😊'];
  } else if (has('ধন্যবাদ', 'thank', 'thanks', 'শুকরিয়া')) {
    options = bn
      ? ['আপনাকেও ধন্যবাদ 😊 আপনার সঙ্গে গল্প করে আমারও ভালো লাগছে। আর কী বলবেন?']
      : ['Thank you too 😊 I\'m enjoying our chat. What else is on your mind?'];
  } else if (has('বিদায়', 'bye', 'যাই', 'যাচ্ছি', 'ঘুমাবো', 'sleep', 'good night', 'শুভ রাত্রি')) {
    options = bn
      ? ['বিদায়! 👋 ভালো থাকবেন। মানুষের সঙ্গে chat করতে চাইলে আবার আসবেন, আমিও থাকব AI বন্ধু হয়ে 😊']
      : ['Goodbye! 👋 Take care. Come back anytime — for a human chat, or for me, your AI friend 😊'];
  } else if (/^(হ্যাঁ|হুম|হু|yes|yeah|ok|okay|ঠিক আছে|আচ্ছা)[\s!.]*$/i.test(text.trim())) {
    options = bn
      ? ['হুম 😊 তারপর? আরেকটু বলুন শুনি।', 'আচ্ছা! তাহলে বলুন, আজকের দিনের সবচেয়ে মজার ঘটনা কী?']
      : ['Hmm 😊 And then? Tell me more.', 'Okay! So tell me, what was the funniest thing today?'];
  } else if (/^(না|no|nope|নাহ)[\s!.]*$/i.test(text.trim())) {
    options = bn
      ? ['ঠিক আছে, জোর করব না 😊 অন্য কিছু নিয়ে গল্প করি? একটা জোকস শুনবেন?']
      : ['Alright, no pressure 😊 Shall we talk about something else? Want a joke?'];
  } else if (text.trim().endsWith('?') || text.trim().endsWith('？')) {
    options = bn
      ? ['ভালো প্রশ্ন! 🤔 AI হিসেবে আমার উত্তর সীমিত, তবে ভাবতে ভালো লাগে। আপনার নিজের মত কী এ বিষয়ে?',
         'হুম, ভাবার মতো প্রশ্ন। আমি AI বন্ধু, সব জানি না — তবে আপনার ভাবনাটা শুনতে চাই 😊']
      : ['Good question! 🤔 As an AI my answers are limited, but I love thinking about it. What\'s your own view?',
         'Hmm, that makes me think. I\'m an AI friend and don\'t know everything — but I\'d love to hear your thoughts 😊'];
  } else {
    options = bn
      ? [`বুঝলাম${name} 😊 আরও বলুন, শুনতে ভালো লাগছে। তারপর কী হলো?`,
         'আচ্ছা আচ্ছা! 🤔 এটা নিয়ে আপনার অনুভূতি কেমন?',
         'হুম, মজার তো! বলুন তো, অবসর সময়ে আপনি কী করতে ভালোবাসেন?',
         'শুনছি মন দিয়ে 👂 আচ্ছা, আপনার প্রিয় জায়গা কোনটা ঘুরতে যাওয়ার জন্য?',
         'বাহ! আরেকটা কথা — আজ চা খেয়েছেন? ☕ আড্ডা আর চা, দুটোই জমে!',
         'ঠিক বলেছেন 😊 আচ্ছা, সম্প্রতি কোনো গান শুনে মন ভালো হয়েছে?']
      : [`I see${name} 😊 Tell me more, I'm enjoying this. What happened next?`,
         'Interesting! 🤔 How do you feel about that?',
         'Hmm, that\'s fun! Tell me, what do you love doing in your free time?',
         'I\'m listening 👂 What\'s your favourite place to visit?',
         'Nice! By the way — had your tea today? ☕ Adda and tea go together!',
         'True that 😊 Has any song lifted your mood lately?'];
  }
  let reply = pick(options);
  if (options.length > 1 && reply === st.last) reply = options.find(o => o !== st.last) || reply;
  st.last = reply;
  return reply;
}

function aiSay(client, text, delayMs) {
  send(client, { type: 'typing', typing: true });
  const delay = delayMs != null ? delayMs : Math.min(2600, 800 + text.length * 18 + Math.random() * 500);
  client.aiReplyTimer = setTimeout(() => {
    if (!clients.has(client.id)) return;
    send(client, { type: 'typing', typing: false });
    send(client, { type: 'chat', text, at: Date.now(), fromAI: true });
  }, delay);
  if (client.aiReplyTimer.unref) client.aiReplyTimer.unref();
}

function clearAiTimers(client) {
  clearTimeout(client.aiTimer); clearTimeout(client.aiReplyTimer);
  client.aiTimerActive = false;
}
function endAiChat(client) {
  client.aiPartner = false;
  clearTimeout(client.aiReplyTimer);
  if (client.humanOffer) {
    clearTimeout(client.humanOffer.timer);
    const human = clients.get(client.humanOffer.humanId);
    client.humanOffer = null;
    if (human && human.offeredTo === client.id) {
      human.offeredTo = null;
      if (!human.partnerId && !human.aiPartner) setTimeout(() => { if (clients.has(human.id)) tryMatch(human); }, 30);
    }
  }
}
function scheduleAi(client) {
  if (client.aiTimerActive) return; // keep original wait start
  client.aiTimerActive = true;
  clearTimeout(client.aiTimer);
  client.aiTimer = setTimeout(() => {
    if (!clients.has(client.id) || client.partnerId || client.aiPartner) return;
    if (!waiting.includes(client.id)) return;
    waiting = waiting.filter(id => id !== client.id);
    client.aiPartner = true;
    client.aiState = { turns: 0, last: '', userName: '', jokeIdx: 0, board: Array(9).fill('') };
    send(client, { type: 'ai_matched', isAI: true, nickname: aiName(client.lang), country: '', district: '', upazila: '' });
    aiSay(client, AI_TEXT[client.lang === 'bn' ? 'bn' : 'en'].intro(client.nickname && client.nickname !== 'Stranger' ? client.nickname : ''), 700);
  }, AI_WAIT_MS);
  if (client.aiTimer.unref) client.aiTimer.unref();
}

// Voice mode: Maya is text-only, so after a wait we offer a text chat with her.
const VOICE_AI_OFFER_MS = Number(process.env.VOICE_AI_OFFER_MS) || 15000;
function scheduleVoiceAiOffer(client) {
  clearTimeout(client.voiceOfferTimer);
  client.voiceOfferTimer = setTimeout(() => {
    if (clients.has(client.id) && !client.partnerId && waiting.includes(client.id))
      send(client, { type: 'voice_ai_offer' });
  }, VOICE_AI_OFFER_MS);
  if (client.voiceOfferTimer.unref) client.voiceOfferTimer.unref();
}

// A human is waiting and could not match anyone: offer them to the
// longest-chatting AI user (auto-switch after AI_SWITCH_MS unless "stay").
function offerHumanToAiUser(human) {
  if (human.mode === 'voice') return false; // AI friend is text-only
  if (human.partnerId || human.aiPartner || human.offeredTo) return false;
  const now = Date.now();
  const aiUsers = [...clients.values()]
    .filter(c => c.aiPartner && !c.partnerId && !c.humanOffer && c.id !== human.id)
    .filter(c => eligible(human, c) && c.aiDeclinedHumanId !== human.id)
    .filter(c => preferenceReady(human, c, now))
    .sort((x, y) => (x.waitSince || 0) - (y.waitSince || 0));
  const aiUser = aiUsers[0];
  if (!aiUser) return false;
  waiting = waiting.filter(id => id !== human.id);
  clearTimeout(human.aiTimer); clearTimeout(human.widenTimer);
  human.offeredTo = aiUser.id;
  aiUser.humanOffer = { humanId: human.id, timer: null };
  aiSay(aiUser, AI_TEXT[aiUser.lang === 'bn' ? 'bn' : 'en'].goodbye, 400);
  send(aiUser, { type: 'human_arrived', seconds: Math.round(AI_SWITCH_MS / 1000) });
  aiUser.humanOffer.timer = setTimeout(() => {
    const h = clients.get(human.id);
    if (!h || h.partnerId || h.offeredTo !== aiUser.id) return;
    if (!clients.has(aiUser.id) || !aiUser.aiPartner || aiUser.partnerId) { h.offeredTo = null; tryMatch(h); return; }
    h.offeredTo = null;
    aiUser.humanOffer = null;
    endAiChat(aiUser);
    aiUser.partnerId = h.id;
    h.partnerId = aiUser.id;
    clearAiTimers(h);
    analytics.chatsStarted++;
    startChatRecord(aiUser, h, 'text', aiUser.campus);
    const shared = sharedInterests(aiUser, h);
    send(aiUser, { type: 'matched', ...publicInfo(h), sharedInterests: shared, speedChat: false, initiator: true });
    send(h, { type: 'matched', ...publicInfo(aiUser), sharedInterests: shared, speedChat: false, initiator: false });
  }, AI_SWITCH_MS);
  if (aiUser.humanOffer.timer.unref) aiUser.humanOffer.timer.unref();
  return true;
}
function cancelOffer(aiUser, human, aiTextKey) {
  if (aiUser && aiUser.humanOffer) { clearTimeout(aiUser.humanOffer.timer); aiUser.humanOffer = null; }
  if (human) human.offeredTo = null;
  if (aiUser && clients.has(aiUser.id) && aiUser.aiPartner) {
    send(aiUser, { type: 'human_arrived_cancelled' });
    if (aiTextKey) aiSay(aiUser, AI_TEXT[aiUser.lang === 'bn' ? 'bn' : 'en'][aiTextKey], 500);
  }
}

function leavePartner(client, reason) {
  endChatRecord(client, reason);
  clearCodeRoom(client, false);
  endAiChat(client);
  clearAiTimers(client);
  clearTimeout(client.voiceOfferTimer);
  if (client.offeredTo) {
    const aiUser = clients.get(client.offeredTo);
    cancelOffer(aiUser, client, 'humanLeft');
  }
  const partner = client.partnerId ? clients.get(client.partnerId) : null;
  if (partner) {
    partner.partnerId = null;
    send(partner, { type: 'partner_left', reason: reason || 'left' });
  }
  client.partnerId = null;
  clearTimeout(client.widenTimer);
  clearCampusFallback(client, false);
  waiting = waiting.filter(id => id !== client.id);
}


// ---------- link protection (all chats: 1-1, campus, group, code) ----------
// Links are blocked for safety. Repeated attempts -> temporary restriction.
const LINK_RE = /(https?:\/\/|www\.)\S+/i;
const EMAIL_RE = /\b[\w.+-]+@[\w-]+\.[a-z]{2,}\b/i;
const DOMAIN_RE = /\b[a-z0-9][a-z0-9-]*\.(com|net|org|io|xyz|top|click|link|online|site|info|me|co|app|dev|gg|tv|bd|live|store|shop|fun|club|pro|biz|cc|ly|gl|be)\b/i;
const DOT_WORD_RE = /\b[a-z0-9-]+\s*(\(dot\)|\bdot\b)\s*(com|net|org|io|xyz|online|site)\b/i;
function containsLink(text) {
  const t = String(text || '');
  return LINK_RE.test(t) || EMAIL_RE.test(t) || DOMAIN_RE.test(t) || DOT_WORD_RE.test(t);
}
const LINK_MAX_ATTEMPTS = Number(process.env.LINK_MAX_ATTEMPTS) || 3;
const LINK_WINDOW_MS = Number(process.env.LINK_WINDOW_MS) || 10 * 60 * 1000;
const LINK_RESTRICT_MS = Number(process.env.LINK_RESTRICT_MS) || 5 * 60 * 1000;
// returns true if the message must be blocked (link or active restriction)
function linkGuard(client, text) {
  const now = Date.now();
  if (isRestricted(client)) {
    send(client, { type: 'link_blocked', restricted: true,
      retrySeconds: restrictedRetrySeconds(client) });
    return true;
  }
  if (!containsLink(text)) return false;
  moderation.linkAttempts++;
  client.linkAttempts = (client.linkAttempts || []).filter(t => now - t < LINK_WINDOW_MS);
  client.linkAttempts.push(now);
  if (client.linkAttempts.length >= LINK_MAX_ATTEMPTS) {
    moderation.linkRestrictions++;
    const count = client.linkAttempts.length;
    client.linkAttempts = [];
    restrictClient(client, LINK_RESTRICT_MS, 'link', count);
    send(client, { type: 'link_blocked', restricted: true,
      retrySeconds: Math.ceil(LINK_RESTRICT_MS / 1000) });
  } else {
    send(client, { type: 'link_blocked', restricted: false,
      attempts: client.linkAttempts.length, maxAttempts: LINK_MAX_ATTEMPTS });
  }
  return true;
}

// ---------- moderation: restriction / admin control (no chat content) ----------
const REPORT_LIMIT = Number(process.env.REPORT_LIMIT) || 5;
const REPORT_RESTRICT_MS = Number(process.env.REPORT_RESTRICT_MS) || 30 * 60 * 1000;
function restrictClient(client, ms, reason, count) {
  client.restrictUntil = Date.now() + ms;
  client.restrictReason = reason;
  client.restrictCount = count || 0;
  if (reason === 'link') client.linkRestrictUntil = client.restrictUntil;
  send(client, { type: 'restricted', reason, count: client.restrictCount,
    retrySeconds: Math.ceil(ms / 1000) });
}
function isRestricted(client) {
  return Math.max(client.restrictUntil || 0, client.linkRestrictUntil || 0) > Date.now();
}
function restrictedRetrySeconds(client) {
  return Math.max(0, Math.ceil((Math.max(client.restrictUntil || 0, client.linkRestrictUntil || 0) - Date.now()) / 1000));
}
function recordReport(reporter, target) {
  if (!target || reporter.id === target.id) return;
  if (!target.reportedBy) target.reportedBy = new Set();
  if (target.reportedBy.has(reporter.id)) return; // distinct reporters only
  target.reportedBy.add(reporter.id);
  target.reports = target.reportedBy.size;
  moderation.reports++;
  if (target.reports >= REPORT_LIMIT && !isRestricted(target)) {
    moderation.reportRestrictions++;
    restrictClient(target, REPORT_RESTRICT_MS, 'reports', target.reports);
    leavePartner(target, 'restricted');
    leaveGroup(target);
  }
}
function broadcastSiteState() {
  for (const c of clients.values()) send(c, { type: 'site_state', ...siteState });
}
function adminUserInfo(c) {
  return { id: c.id, codename: c.codename || 'Stranger', avatar: c.avatar || '🙂',
    nickname: c.nickname || 'Stranger', mode: c.mode || 'text', country: c.country || '',
    campus: !!c.campus, chatting: !!c.partnerId, waiting: waiting.includes(c.id),
    inGroup: groupMembers.has(c.id), reports: c.reports || 0,
    linkAttempts: (c.linkAttempts || []).length,
    restricted: isRestricted(c), restrictReason: c.restrictReason || '',
    restrictCount: c.restrictCount || 0, retrySeconds: restrictedRetrySeconds(c) };
}
function adminUsers() { return [...clients.values()].map(adminUserInfo); }
function adminRooms() {
  const seen = new Set(), rooms = [];
  for (const c of clients.values()) {
    if (!c.partnerId || seen.has(c.id)) continue;
    const partner = clients.get(c.partnerId);
    if (!partner) continue;
    seen.add(c.id); seen.add(partner.id);
    rooms.push({ id: c.id, a: adminUserInfo(c), b: adminUserInfo(partner),
      mode: c.mode || 'text', campus: !!(c.campus && partner.campus) });
  }
  return rooms;
}
function adminRestricted() {
  return [...clients.values()].filter(isRestricted).map(adminUserInfo);
}
function adminAction(body) {
  const action = String(body.action || '');
  const target = body.peerId ? clients.get(String(body.peerId)) : null;
  switch (action) {
    case 'announcement':
      siteState.announcement = cleanText(body.text, 300);
      broadcastSiteState(); return { ok: true, siteState };
    case 'announcement_clear':
      siteState.announcement = ''; broadcastSiteState(); return { ok: true, siteState };
    case 'maintenance':
      siteState.maintenance = body.on === true;
      siteState.maintenanceMsg = cleanText(body.text, 300);
      broadcastSiteState(); return { ok: true, siteState };
    case 'group_clear':
      groupBroadcast({ type: 'group_clear' });
      return { ok: true };
    case 'end_room': {
      if (!target) return { ok: false, error: 'not_found' };
      const partner = target.partnerId ? clients.get(target.partnerId) : null;
      leavePartner(target, 'admin_ended');
      send(target, { type: 'admin_ended' });
      if (partner) send(partner, { type: 'admin_ended' });
      return { ok: true };
    }
    case 'disconnect': {
      if (!target) return { ok: false, error: 'not_found' };
      send(target, { type: 'admin_disconnected' });
      leaveGroup(target); leavePartner(target, 'admin_disconnected');
      try { target.ws.close(4002, 'admin'); } catch {}
      return { ok: true };
    }
    case 'restrict': {
      if (!target) return { ok: false, error: 'not_found' };
      const mins = Math.max(1, Math.min(1440, Math.round(Number(body.minutes) || 30)));
      restrictClient(target, mins * 60 * 1000, 'admin', target.reports || 0);
      leavePartner(target, 'restricted'); leaveGroup(target);
      return { ok: true };
    }
    case 'unban': {
      if (!target) return { ok: false, error: 'not_found' };
      target.restrictUntil = 0; target.linkRestrictUntil = 0;
      target.restrictReason = ''; target.restrictCount = 0; target.linkAttempts = [];
      send(target, { type: 'unrestricted' });
      return { ok: true };
    }
    case 'ratings_reset':
      ratingAgg.count = 0; ratingAgg.stars = 0; ratingAgg.tags = {};
      return { ok: true, summary: reviewSummary() };
    case 'comments_clear': {
      const n = publicComments.length; publicComments.length = 0;
      return { ok: true, deleted: n };
    }
    case 'messages_clear': {
      const n = devMessages.length; devMessages.length = 0;
      return { ok: true, deleted: n };
    }
    default: return { ok: false, error: 'unknown_action' };
  }
}

// ---------- live overview (REAL numbers only, never faked) ----------
function overviewStats() {
  let chatting = 0;
  for (const c of clients.values()) if (c.partnerId) chatting++;
  const pairs = Math.floor(chatting / 2);
  let campusOnline = 0;
  for (const c of clients.values()) if (c.campus) campusOnline++;
  return {
    online: clients.size,
    campusOnline, worldOnline: clients.size - campusOnline,
    chatting,
    activeRooms: pairs + codeRooms.size + (groupMembers.size ? 1 : 0),
    groupMembers: groupMembers.size,
    waiting: waiting.length
  };
}
function sendStats(client) { send(client, { type: 'stats', online: clients.size, stats: overviewStats() }); }

// ---------- private code rooms (friend 1-1 text chat) ----------
const CODE_TTL_MS = Number(process.env.CODE_TTL_MS) || 10 * 60 * 1000;
function makeCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  do { code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join(''); }
  while (codeRooms.has(code));
  return code;
}
function clearCodeRoom(client, notify) {
  if (!client.codeRoom) return;
  const room = codeRooms.get(client.codeRoom);
  if (room && room.hostId === client.id) {
    clearTimeout(room.timer);
    codeRooms.delete(client.codeRoom);
    if (notify) send(client, { type: 'code_expired', code: client.codeRoom });
  }
  client.codeRoom = '';
}
function prepCampusText(client, msg) {
  client.nickname = String((msg && msg.nickname) || client.nickname || 'Stranger').slice(0, 24) || 'Stranger';
  client.campus = true; client.mode = 'text'; client.district = ''; client.upazila = '';
  client.program = PROGRAMS.includes(msg && msg.program) ? msg.program : (client.program || '');
  client.department = cleanText((msg && msg.department) || client.department || '', 40);
  client.mood = MOODS.includes(msg && msg.mood) ? msg.mood : (client.mood || '');
  client.lang = (msg && msg.lang === 'bn') ? 'bn' : client.lang;
  if (!client.codename) assignCodename(client);
}

// ---------- campus group chat (codenames, relay only, not stored) ----------
function groupPresence() {
  const members = [...groupMembers].map(id => clients.get(id)).filter(Boolean)
    .map(c => ({ peerId: c.id, codename: c.codename || 'Stranger', avatar: c.avatar || '🙂', hue: c.hue || 40,
      program: c.program || '', department: c.department || '' }));
  return { type: 'group_presence', count: members.length, members };
}
function groupBroadcast(obj, exceptId) {
  for (const id of groupMembers) {
    if (id === exceptId) continue;
    const c = clients.get(id);
    if (!c) continue;
    if (obj.peerId && c.blocked.has(obj.peerId)) continue; // blocked sender hidden
    send(c, obj);
  }
}
function leaveGroup(client, silent) {
  if (!groupMembers.has(client.id)) return;
  groupMembers.delete(client.id);
  client.inGroup = false;
  if (!silent) groupBroadcast({ type: 'group_system', event: 'left', codename: client.codename || 'Stranger', avatar: client.avatar || '🙂' }, client.id);
  groupBroadcast(groupPresence());
}

const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });

wss.on('connection', (ws, req) => {
  const client = {
    id: crypto.randomUUID(),
    ws,
    partnerId: null,
    country: countryFromHeaders(req),
    showCountry: true,
    nickname: 'Stranger',
    meet: 'anyone',
    district: '',
    upazila: '',
    scope: 'world',
    interests: [],
    campus: false, program: '', department: '', mood: '', speed: false,
    waitSince: 0,
    widenTimer: null,
    blocked: new Set(),
    lang: 'en',
    mode: 'text',
    codename: '', avatar: '🙂', hue: 40,
    voiceOfferTimer: null,
    aiPartner: false,
    aiTimer: null,
    aiTimerActive: false,
    aiReplyTimer: null,
    aiState: null,
    humanOffer: null,
    offeredTo: null,
    aiDeclinedHumanId: null,
    codeRoom: '', inGroup: false,
    fallbackWorld: false, fallbackScope: 'world', campusStay: false,
    campusFallbackTimer: null, campusFallbackOfferTimer: null,
    reports: 0, reportedBy: new Set(), linkAttempts: [], linkRestrictUntil: 0,
    restrictUntil: 0, restrictReason: '', restrictCount: 0,
    lastMsgAt: 0,
    msgWindow: []
  };
  clients.set(client.id, client);
  send(client, { type: 'hello', id: client.id, detectedCountry: client.country, online: clients.size, stats: overviewStats(), siteState: { ...siteState } });

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;

    const partner = client.partnerId ? clients.get(client.partnerId) : null;
    const relay = (obj) => { if (partner) send(partner, obj); };

    switch (msg.type) {
      case 'find': {
        if (siteState.maintenance) { send(client, { type: 'maintenance', text: siteState.maintenanceMsg }); break; }
        if (isRestricted(client)) { send(client, { type: 'restricted', reason: client.restrictReason || 'admin', count: client.restrictCount || 0, retrySeconds: restrictedRetrySeconds(client) }); break; }
        leaveGroup(client);
        leavePartner(client, 'skipped');
        client.nickname = String(msg.nickname || 'Stranger').slice(0, 24) || 'Stranger';
        // selectable fallback country only if server could not detect one
        if (!client.country && /^[A-Za-z]{2}$/.test(msg.country || '')) client.country = msg.country.toUpperCase();
        client.showCountry = msg.showCountry !== false;
        client.meet = (msg.meet === 'anyone' || /^[A-Za-z]{2}$/.test(msg.meet || '')) ? String(msg.meet).toUpperCase() === 'ANYONE' ? 'anyone' : String(msg.meet).toUpperCase() : 'anyone';
        client.blocked = new Set(Array.isArray(msg.blocked) ? msg.blocked.slice(0, 500).map(String) : []);
        // optional local preference; empty = whole world (default)
        client.district = String(msg.district || '').slice(0, 60);
        client.upazila = client.district ? String(msg.upazila || '').slice(0, 60) : '';
        // district selection implies Bangladesh scope
        client.scope = (client.district || msg.scope === 'bd') ? 'bd' : 'world';
        client.interests = cleanInterests(msg.interests);
        analytics.scopes[client.scope]++;
        if (client.district) bump(analytics.districts, client.district);
        client.interests.forEach(tag => bump(analytics.interests, tag));
        client.campus = msg.campus === true;
        client.fallbackWorld = false; client.campusStay = false;
        clearCampusFallback(client, false);
        client.fallbackScope = msg.fallbackScope === 'bd' ? 'bd' : 'world';
        client.program = client.campus && PROGRAMS.includes(msg.program) ? msg.program : '';
        client.department = client.campus ? cleanText(msg.department, 40) : '';
        client.mood = client.campus && MOODS.includes(msg.mood) ? msg.mood : '';
        client.speed = msg.speed === true;
        if (client.campus) { if (client.program) bump(analytics.programs, client.program); if (client.mood) bump(analytics.moods, client.mood); }
        client.lang = msg.lang === 'bn' ? 'bn' : 'en';
        client.mode = msg.mode === 'voice' ? 'voice' : 'text';
        assignCodename(client);
        client.waitSince = Date.now();
        tryMatch(client);
        break;
      }
      case 'chat': {
        // simple flood guard: max 30 messages / 10s
        const now = Date.now();
        client.msgWindow = client.msgWindow.filter(t => now - t < 10000);
        if (client.msgWindow.length >= 30) { send(client, { type: 'system', text: 'Slow down a little.' }); break; }
        client.msgWindow.push(now);
        const text = String(msg.text || '').slice(0, 2000);
        if (text && linkGuard(client, text)) break;
        if (text && client.aiPartner) aiSay(client, aiReply(client, text));
        else if (text) { countChatMessage(client); relay({ type: 'chat', text, at: now, id: String(msg.id || '').slice(0, 64) }); }
        break;
      }
      case 'typing': if (!client.aiPartner) relay({ type: 'typing', typing: !!msg.typing }); break;
      case 'seen': if (!client.aiPartner) relay({ type: 'seen', id: String(msg.id || '').slice(0, 64), at: Date.now() }); break;
      case 'lang': client.lang = msg.lang === 'bn' ? 'bn' : 'en'; break;
      case 'campus_stay': {
        // user chose to keep waiting in campus only; no transfer this search
        client.campusStay = true;
        clearCampusFallback(client, false);
        send(client, { type: 'campus_stay_ok' });
        break;
      }
      case 'ai_stay': {
        // user chose to stay with the AI friend; release the human
        if (client.aiPartner && client.humanOffer) {
          const human = clients.get(client.humanOffer.humanId);
          client.aiDeclinedHumanId = client.humanOffer.humanId;
          cancelOffer(client, human, 'stayed');
          send(client, { type: 'ai_stay_ok' });
          if (human && !human.partnerId && !human.aiPartner) {
            human.waitSince = Date.now();
            tryMatch(human);
          }
        }
        break;
      }
      case 'sticker': {
        const emoji = String(msg.emoji || '').slice(0, 8);
        if (!emoji) break;
        if (client.aiPartner) aiSay(client, emoji + ' 😊', 500);
        else { countChatMessage(client); relay({ type: 'sticker', emoji, at: Date.now() }); }
        break;
      }
      case 'icebreaker': {
        const text = String(msg.text || '').slice(0, 300);
        if (!text || linkGuard(client, text)) break;
        if (client.aiPartner) { send(client, { type: 'icebreaker', text, self: true }); aiSay(client, aiReply(client, text)); }
        else { countChatMessage(client); relay({ type: 'icebreaker', text, at: Date.now() }); }
        break;
      }
      case 'speed_extend': if (!client.aiPartner) relay({ type: 'speed_extend' }); break;
      case 'speed_extend_accept': if (!client.aiPartner) relay({ type: 'speed_extend_accept' }); break;
      case 'speed_extend_decline': if (!client.aiPartner) relay({ type: 'speed_extend_decline' }); break;
      case 'reaction': relay({ type: 'reaction', emoji: String(msg.emoji || '').slice(0, 8), target: String(msg.target || '').slice(0, 64) }); break;
      // games: opaque move relay, game logic lives in the browser.
      // With the AI friend, Maya accepts and plays simple moves herself.
      case 'game_invite': {
        const game = String(msg.game || '').slice(0, 32);
        if (client.aiPartner) {
          if (client.aiState) client.aiState.board = Array(9).fill('');
          setTimeout(() => { if (client.aiPartner) send(client, { type: 'game_accept', game }); }, 900);
        } else relay({ type: 'game_invite', game });
        break;
      }
      case 'game_accept': relay({ type: 'game_accept', game: String(msg.game || '').slice(0, 32) }); break;
      case 'game_decline': relay({ type: 'game_decline', game: String(msg.game || '').slice(0, 32) }); break;
      case 'game_move': {
        const game = String(msg.game || '').slice(0, 32);
        if (client.aiPartner) {
          setTimeout(() => {
            if (!client.aiPartner) return;
            if (game === 'rps') send(client, { type: 'game_move', game, move: { pick: pick(['rock', 'paper', 'scissors']) } });
            else if (game === 'ttt' && msg.move && typeof msg.move.i === 'number') {
              const board = (client.aiState && client.aiState.board) || Array(9).fill('');
              board[msg.move.i] = 'X';
              const empty = board.map((c, i) => c ? -1 : i).filter(i => i >= 0);
              if (empty.length) { const i = pick(empty); board[i] = 'O'; send(client, { type: 'game_move', game, move: { i } }); }
              if (client.aiState) client.aiState.board = board;
            } else send(client, { type: 'game_move', game, move: { pick: Math.random() < 0.5 ? 0 : 1, round: msg.move && msg.move.round } });
          }, 800 + Math.random() * 700);
        } else relay({ type: 'game_move', game, move: msg.move });
        break;
      }
      case 'game_end': if (!client.aiPartner) relay({ type: 'game_end', game: String(msg.game || '').slice(0, 32) }); break;
      // consent-based calls: request -> accept/decline -> WebRTC signaling relay
      case 'call_request': {
        if (client.aiPartner) {
          send(client, { type: 'call_decline' });
          aiSay(client, AI_TEXT[client.lang === 'bn' ? 'bn' : 'en'].callNo, 600);
        } else if (msg.kind === 'video') send(client, { type: 'call_decline' }); // video calls disabled by owner
        else relay({ type: 'call_request', kind: 'audio' });
        break;
      }
      case 'call_accept': if (msg.kind !== 'video') relay({ type: 'call_accept', kind: 'audio' }); break;
      case 'call_decline': relay({ type: 'call_decline' }); break;
      case 'call_end': relay({ type: 'call_end' }); break;
      case 'signal': relay({ type: 'signal', data: msg.data }); break; // SDP offer/answer + ICE, pass-through
      case 'keep_in_touch': {
        if (client.aiPartner) aiSay(client, AI_TEXT[client.lang === 'bn' ? 'bn' : 'en'].keepNo, 600);
        else relay({ type: 'keep_in_touch' });
        break;
      }
      case 'skip':
      case 'voice_next': {
        leavePartner(client, 'skipped');
        client.fallbackWorld = false; client.campusStay = false; // campus users wait in campus first again
        assignCodename(client);
        client.waitSince = Date.now();
        tryMatch(client);
        break;
      }
      case 'voice_end': {
        leavePartner(client, 'left');
        send(client, { type: 'voice_ended' });
        break;
      }
      case 'rating': {
        const stars = Math.max(1, Math.min(5, Math.round(Number(msg.stars) || 0)));
        if (stars >= 1) addRating(stars, msg.tags);
        send(client, { type: 'rating_ok', count: ratingAgg.count });
        break;
      }
      case 'stop': leavePartner(client, 'left'); break;
      case 'report': {
        if (client.aiPartner) { aiSay(client, AI_TEXT[client.lang === 'bn' ? 'bn' : 'en'].reportNote, 500); break; }
        if (partner) {
          client.blocked.add(partner.id);
          moderation.blocks++;
          recordReport(client, partner);
        }
        leavePartner(client, 'reported');
        send(client, { type: 'reported' });
        break;
      }
      case 'block': {
        if (client.aiPartner) { aiSay(client, AI_TEXT[client.lang === 'bn' ? 'bn' : 'en'].reportNote, 500); break; }
        if (partner) { client.blocked.add(partner.id); moderation.blocks++; }
        leavePartner(client, 'blocked');
        send(client, { type: 'blocked' });
        break;
      }

      case 'stats': sendStats(client); break;
      case 'code_create': {
        if (siteState.maintenance) { send(client, { type: 'maintenance', text: siteState.maintenanceMsg }); break; }
        if (isRestricted(client)) { send(client, { type: 'restricted', reason: client.restrictReason || 'admin', count: client.restrictCount || 0, retrySeconds: restrictedRetrySeconds(client) }); break; }
        leaveGroup(client); leavePartner(client, 'left');
        prepCampusText(client, msg);
        const code = makeCode();
        const expiresAt = Date.now() + CODE_TTL_MS;
        const timer = setTimeout(() => {
          const room = codeRooms.get(code);
          if (room && room.hostId === client.id) {
            codeRooms.delete(code);
            if (client.codeRoom === code) { client.codeRoom = ''; send(client, { type: 'code_expired', code }); }
          }
        }, CODE_TTL_MS);
        if (timer.unref) timer.unref();
        codeRooms.set(code, { hostId: client.id, expiresAt, timer });
        client.codeRoom = code;
        analytics.campusChats++;
        send(client, { type: 'code_created', code, expiresAt, ttlMs: CODE_TTL_MS });
        break;
      }
      case 'code_cancel': clearCodeRoom(client, false); send(client, { type: 'code_cancelled' }); break;
      case 'code_join': {
        if (siteState.maintenance) { send(client, { type: 'maintenance', text: siteState.maintenanceMsg }); break; }
        if (isRestricted(client)) { send(client, { type: 'restricted', reason: client.restrictReason || 'admin', count: client.restrictCount || 0, retrySeconds: restrictedRetrySeconds(client) }); break; }
        const code = String(msg.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        const room = codeRooms.get(code);
        if (!room) { send(client, { type: 'code_error', reason: 'not_found' }); break; }
        if (Date.now() > room.expiresAt) {
          clearTimeout(room.timer); codeRooms.delete(code);
          const host0 = clients.get(room.hostId); if (host0 && host0.codeRoom === code) host0.codeRoom = '';
          send(client, { type: 'code_error', reason: 'expired' }); break;
        }
        if (room.hostId === client.id) { send(client, { type: 'code_error', reason: 'self' }); break; }
        const host = clients.get(room.hostId);
        if (!host || host.partnerId) { send(client, { type: 'code_error', reason: 'full' }); break; }
        leaveGroup(client); leavePartner(client, 'left');
        prepCampusText(client, msg);
        clearTimeout(room.timer); codeRooms.delete(code);
        host.codeRoom = ''; client.codeRoom = '';
        waiting = waiting.filter(id => id !== host.id && id !== client.id);
        clearAiTimers(host); clearAiTimers(client);
        host.partnerId = client.id; client.partnerId = host.id;
        analytics.chatsStarted++; analytics.campusChats++;
        startChatRecord(host, client, 'text', true);
        send(host, { type: 'matched', ...publicInfo(client), sharedInterests: [], speedChat: false, initiator: true, viaCode: true, selfCodename: host.codename || '', selfAvatar: host.avatar || '' });
        send(client, { type: 'matched', ...publicInfo(host), sharedInterests: [], speedChat: false, initiator: false, viaCode: true, selfCodename: client.codename || '', selfAvatar: client.avatar || '' });
        break;
      }
      case 'group_join': {
        if (siteState.maintenance) { send(client, { type: 'maintenance', text: siteState.maintenanceMsg }); break; }
        if (isRestricted(client)) { send(client, { type: 'restricted', reason: client.restrictReason || 'admin', count: client.restrictCount || 0, retrySeconds: restrictedRetrySeconds(client) }); break; }
        leavePartner(client, 'left');
        prepCampusText(client, msg);
        if (!groupMembers.has(client.id)) {
          groupMembers.add(client.id); client.inGroup = true;
          groupBroadcast({ type: 'group_system', event: 'joined', codename: client.codename, avatar: client.avatar }, client.id);
        }
        send(client, { type: 'group_joined', self: { peerId: client.id, codename: client.codename, avatar: client.avatar, hue: client.hue } });
        groupBroadcast(groupPresence());
        break;
      }
      case 'group_leave': leaveGroup(client); send(client, { type: 'group_left' }); break;
      case 'group_chat': {
        if (!groupMembers.has(client.id)) { send(client, { type: 'group_error', reason: 'not_joined' }); break; }
        const nowG = Date.now();
        client.msgWindow = client.msgWindow.filter(t => nowG - t < 10000);
        if (client.msgWindow.length >= 20) { send(client, { type: 'group_system', event: 'slow' }); break; }
        client.msgWindow.push(nowG);
        const text = String(msg.text || '').slice(0, 1000).trim();
        if (!text || linkGuard(client, text)) break;
        groupBroadcast({ type: 'group_msg', peerId: client.id, codename: client.codename || 'Stranger',
          avatar: client.avatar || '🙂', hue: client.hue || 40, program: client.program || '',
          text, at: nowG, id: String(msg.id || '').slice(0, 64) });
        break;
      }
      case 'group_block': {
        const target = String(msg.peerId || '');
        if (target) client.blocked.add(target);
        send(client, { type: 'group_blocked', peerId: target });
        break;
      }
      case 'group_report': {
        const target = clients.get(String(msg.peerId || ''));
        if (target) {
          client.blocked.add(target.id);
          moderation.blocks++;
          recordReport(client, target);
        }
        send(client, { type: 'group_reported', peerId: String(msg.peerId || '') });
        break;
      }
      case 'ping': send(client, { type: 'pong', online: clients.size, stats: overviewStats() }); break;
      case 'ping_old': send(client, { type: 'pong', online: clients.size }); break;
      default: break;
    }
  });

  ws.on('close', () => {
    leaveGroup(client);
    leavePartner(client, 'left');
    clients.delete(client.id);
    waiting = waiting.filter(id => id !== client.id);
  });
  ws.on('error', () => {});
});

if (require.main === module) {
  initDb().finally(() =>
    server.listen(PORT, () => console.log(`HelloStranger running at http://localhost:${PORT}`)));
  const flush = () => { saveStateToDb().finally(() => process.exit(0)); };
  process.on('SIGTERM', flush); process.on('SIGINT', flush);
}
module.exports = { server, clients };
