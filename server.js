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
  '.xml': 'application/xml; charset=utf-8'
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, online: clients.size, waiting: waiting.length }));
  }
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

function countryFromHeaders(req) {
  // Cloudflare / Render / Railway style headers, if present.
  const h = req.headers || {};
  const cc = h['cf-ipcountry'] || h['x-vercel-ip-country'] || h['x-country-code'] || '';
  return /^[A-Za-z]{2}$/.test(cc) ? cc.toUpperCase() : '';
}

function send(client, obj) {
  if (client && client.ws.readyState === 1) client.ws.send(JSON.stringify(obj));
}

function publicInfo(client) {
  return {
    peerId: client.id,
    country: client.showCountry ? client.country : '',
    nickname: client.nickname || 'Stranger'
  };
}

function tryMatch(client) {
  // remove stale waiting entries
  waiting = waiting.filter(id => clients.has(id) && !clients.get(id).partnerId && id !== client.id);
  for (let i = 0; i < waiting.length; i++) {
    const other = clients.get(waiting[i]);
    if (!other) continue;
    // never rematch blocked/reported either way
    if (client.blocked.has(other.id) || other.blocked.has(client.id)) continue;
    // who-to-meet preference: 'anyone' or a 2-letter country code
    if (client.meet !== 'anyone' && other.country !== client.meet) continue;
    if (other.meet !== 'anyone' && client.country !== other.meet) continue;
    waiting.splice(i, 1);
    client.partnerId = other.id;
    other.partnerId = client.id;
    send(client, { type: 'matched', ...publicInfo(other), initiator: true });
    send(other, { type: 'matched', ...publicInfo(client), initiator: false });
    return true;
  }
  if (!waiting.includes(client.id)) waiting.push(client.id);
  send(client, { type: 'waiting', online: clients.size });
  return false;
}

function leavePartner(client, reason) {
  const partner = client.partnerId ? clients.get(client.partnerId) : null;
  if (partner) {
    partner.partnerId = null;
    send(partner, { type: 'partner_left', reason: reason || 'left' });
  }
  client.partnerId = null;
  waiting = waiting.filter(id => id !== client.id);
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
    blocked: new Set(),
    reports: 0,
    lastMsgAt: 0,
    msgWindow: []
  };
  clients.set(client.id, client);
  send(client, { type: 'hello', id: client.id, detectedCountry: client.country, online: clients.size });

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;

    const partner = client.partnerId ? clients.get(client.partnerId) : null;
    const relay = (obj) => { if (partner) send(partner, obj); };

    switch (msg.type) {
      case 'find': {
        leavePartner(client, 'skipped');
        client.nickname = String(msg.nickname || 'Stranger').slice(0, 24) || 'Stranger';
        // selectable fallback country only if server could not detect one
        if (!client.country && /^[A-Za-z]{2}$/.test(msg.country || '')) client.country = msg.country.toUpperCase();
        client.showCountry = msg.showCountry !== false;
        client.meet = (msg.meet === 'anyone' || /^[A-Za-z]{2}$/.test(msg.meet || '')) ? String(msg.meet).toUpperCase() === 'ANYONE' ? 'anyone' : String(msg.meet).toUpperCase() : 'anyone';
        client.blocked = new Set(Array.isArray(msg.blocked) ? msg.blocked.slice(0, 500).map(String) : []);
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
        if (text) relay({ type: 'chat', text, at: now });
        break;
      }
      case 'typing': relay({ type: 'typing', typing: !!msg.typing }); break;
      case 'reaction': relay({ type: 'reaction', emoji: String(msg.emoji || '').slice(0, 8), target: String(msg.target || '').slice(0, 64) }); break;
      // games: opaque move relay, game logic lives in the browser
      case 'game_invite': relay({ type: 'game_invite', game: String(msg.game || '').slice(0, 32) }); break;
      case 'game_accept': relay({ type: 'game_accept', game: String(msg.game || '').slice(0, 32) }); break;
      case 'game_decline': relay({ type: 'game_decline', game: String(msg.game || '').slice(0, 32) }); break;
      case 'game_move': relay({ type: 'game_move', game: String(msg.game || '').slice(0, 32), move: msg.move }); break;
      case 'game_end': relay({ type: 'game_end', game: String(msg.game || '').slice(0, 32) }); break;
      // consent-based calls: request -> accept/decline -> WebRTC signaling relay
      case 'call_request': relay({ type: 'call_request', kind: msg.kind === 'video' ? 'video' : 'audio' }); break;
      case 'call_accept': relay({ type: 'call_accept', kind: msg.kind === 'video' ? 'video' : 'audio' }); break;
      case 'call_decline': relay({ type: 'call_decline' }); break;
      case 'call_end': relay({ type: 'call_end' }); break;
      case 'signal': relay({ type: 'signal', data: msg.data }); break; // SDP offer/answer + ICE, pass-through
      case 'keep_in_touch': relay({ type: 'keep_in_touch' }); break;
      case 'skip': {
        leavePartner(client, 'skipped');
        tryMatch(client);
        break;
      }
      case 'stop': leavePartner(client, 'left'); break;
      case 'report': {
        if (partner) {
          client.blocked.add(partner.id);
          partner.reports += 1;
          // basic abuse throttle: many reports -> disconnect that connection
          if (partner.reports >= 5) { try { partner.ws.close(4001, 'reported'); } catch {} }
        }
        leavePartner(client, 'reported');
        send(client, { type: 'reported' });
        break;
      }
      case 'block': {
        if (partner) client.blocked.add(partner.id);
        leavePartner(client, 'blocked');
        send(client, { type: 'blocked' });
        break;
      }
      case 'ping': send(client, { type: 'pong', online: clients.size }); break;
      default: break;
    }
  });

  ws.on('close', () => {
    leavePartner(client, 'left');
    clients.delete(client.id);
    waiting = waiting.filter(id => id !== client.id);
  });
  ws.on('error', () => {});
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`HelloStranger running at http://localhost:${PORT}`));
}
module.exports = { server, clients };
