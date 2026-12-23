'use strict';
/* HelloStranger frontend - original code. No sign-up. Relay-only chat.
   TURN: for some mobile networks WebRTC needs a TURN server.
   Fill TURN_URL / TURN_USERNAME / TURN_CREDENTIAL after creating a free
   TURN account (see README_BN.md). STUN alone works on most networks. */
const TURN = { urls: '', username: '', credential: '' }; // <-- free TURN placeholder
const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];
if (TURN.urls) ICE_SERVERS.push(TURN);

const $ = id => document.getElementById(id);
const COUNTRIES = [['BD','Bangladesh'],['IN','India'],['PK','Pakistan'],['NP','Nepal'],['LK','Sri Lanka'],['EG','Egypt'],['SA','Saudi Arabia'],['AE','UAE'],['QA','Qatar'],['KW','Kuwait'],['MY','Malaysia'],['ID','Indonesia'],['PH','Philippines'],['TH','Thailand'],['VN','Vietnam'],['CN','China'],['JP','Japan'],['KR','South Korea'],['TR','Türkiye'],['GB','United Kingdom'],['US','United States'],['CA','Canada'],['AU','Australia'],['DE','Germany'],['FR','France'],['ES','Spain'],['IT','Italy'],['BR','Brazil'],['MX','Mexico'],['NG','Nigeria'],['ZA','South Africa'],['KE','Kenya'],['RU','Russia'],['UA','Ukraine'],['PL','Poland'],['NL','Netherlands'],['SE','Sweden'],['NO','Norway'],['CH','Switzerland'],['SG','Singapore']];
const flag = cc => /^[A-Z]{2}$/.test(cc || '') ? String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0))) : '🌍';
const countryName = cc => (COUNTRIES.find(c => c[0] === cc) || [cc, cc || 'Somewhere'])[1];

const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('hs_' + k)); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hs_' + k, JSON.stringify(v)); } catch {} }
};
let settings = Object.assign({ meet: 'anyone', showCountry: true, saveHistory: true, sounds: true, darkMode: true, country: 'BD', nickname: '' }, store.get('settings', {}));
let blocked = store.get('blocked', []);
let friends = store.get('friends', []);
let history = store.get('history', []).filter(h => Date.now() - h.at < 7 * 24 * 3600 * 1000);
let passport = store.get('passport', []);

let ws = null, myId = '', detectedCountry = '', peer = null, chatLog = [], keepMine = false, keepTheirs = false;
let pc = null, localStream = null, callKind = null, pendingCallKind = null, inCall = false;

function saveSettings() { store.set('settings', settings); }
function beep() {
  if (!settings.sounds) return;
  try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.value = 0.06; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.15); } catch {}
}
function show(view) {
  ['home', 'chat', 'friends', 'history', 'settings'].forEach(v => $('view-' + v).hidden = v !== view);
  $('tabs').hidden = view === 'home';
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === view));
  if (view === 'friends') renderFriends();
  if (view === 'history') renderHistory();
  if (view === 'settings') renderSettings();
}
document.querySelectorAll('.tab').forEach(t => t.onclick = () => show(t.dataset.tab));

function fillCountries() {
  $('countrySelect').innerHTML = COUNTRIES.map(([c, n]) => `<option value="${c}">${flag(c)} ${n}</option>`).join('');
  $('countrySelect').value = settings.country;
  $('meetSelect').innerHTML = '<option value="anyone">Anyone, anywhere</option>' + COUNTRIES.map(([c, n]) => `<option value="${c}">${flag(c)} ${n} only</option>`).join('');
  $('nickname').value = settings.nickname || '';
}
function applyTheme() { document.body.classList.toggle('light', !settings.darkMode); }

function sysMsg(text) { const d = document.createElement('div'); d.className = 'sys'; d.textContent = text; $('messages').appendChild(d); scrollDown(); }
function bubble(text, mine) {
  const d = document.createElement('div'); d.className = 'bubble ' + (mine ? 'me' : 'them'); d.textContent = text;
  $('messages').appendChild(d); scrollDown();
  chatLog.push({ from: mine ? 'me' : 'them', text, at: Date.now() });
}
function scrollDown() { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }
function setChatEnabled(on) {
  ['msgInput', 'sendBtn', 'audioBtn', 'videoBtn', 'keepBtn', 'reportBtn'].forEach(id => $(id).disabled = !on);
}

function connect() {
  return new Promise((resolve, reject) => {
    if (ws && ws.readyState === 1) return resolve();
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(proto + '//' + location.host);
    ws.onopen = () => resolve();
    ws.onerror = reject;
    ws.onmessage = ev => { try { onServer(JSON.parse(ev.data)); } catch {} };
    ws.onclose = () => { if (peer) sysMsg('Connection lost. Press Skip to try again.'); };
    setInterval(() => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping' })); }, 25000);
  });
}
function sendWs(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }

async function findStranger() {
  await connect();
  peer = null; chatLog = []; keepMine = keepTheirs = false; endCallLocal(false);
  $('messages').innerHTML = ''; $('gameBox').hidden = true; $('gameMenu').hidden = true;
  $('peerTitle').textContent = 'Finding someone…'; setChatEnabled(false);
  sysMsg('Looking for a stranger… If nobody is online yet, stay a moment or invite a friend with the share button ↗');
  sendWs({ type: 'find', nickname: settings.nickname, country: settings.country, showCountry: settings.showCountry, meet: settings.meet, blocked });
}

function saveChatToHistory() {
  if (!settings.saveHistory || !peer || chatLog.length === 0) return;
  history.unshift({ at: Date.now(), country: peer.country || '', nickname: peer.nickname || 'Stranger', messages: chatLog.slice(-60) });
  history = history.slice(0, 50); store.set('history', history);
}
function maybeFriend() {
  if (keepMine && keepTheirs && peer && !friends.some(f => f.peerId === peer.peerId)) {
    friends.unshift({ peerId: peer.peerId, nickname: peer.nickname || 'Stranger', country: peer.country || '', at: Date.now() });
    store.set('friends', friends);
    sysMsg('🤝 You both chose Keep in touch. Saved in Friends (this browser only).');
  }
}

function onServer(msg) {
  if (msg.online) $('onlineCount').textContent = msg.online + ' online';
  switch (msg.type) {
    case 'hello': myId = msg.id; detectedCountry = msg.detectedCountry || ''; if (detectedCountry) { settings.country = detectedCountry; $('countrySelect').value = detectedCountry; } break;
    case 'waiting': $('peerTitle').textContent = 'Waiting for a stranger…'; break;
    case 'matched': {
      peer = msg; chatLog = []; keepMine = keepTheirs = false;
      const where = msg.country ? `${flag(msg.country)} ${countryName(msg.country)}` : '🌍 Somewhere';
      $('peerTitle').textContent = `${where} · ${msg.nickname || 'Stranger'}`;
      $('messages').innerHTML = '';
      sysMsg(`You're chatting with ${where}. Say hi!\nBe kind, and keep personal details to yourself.\nMessages are relayed only and never saved on our server.`);
      setChatEnabled(true); beep();
      if (msg.country && !passport.includes(msg.country)) { passport.push(msg.country); store.set('passport', passport); }
      $('msgInput').focus();
      break;
    }
    case 'chat': bubble(msg.text, false); beep(); break;
    case 'typing': $('typing').hidden = !msg.typing; break;
    case 'partner_left': saveChatToHistory(); endCallLocal(false); peer = null; setChatEnabled(false); $('peerTitle').textContent = 'Stranger left'; sysMsg('The stranger left. Press Skip to meet someone new.'); break;
    case 'reported': sysMsg('Reported. You will not be matched with them again. Press Skip for someone new.'); break;
    case 'blocked': sysMsg('Blocked. You will not be matched with them again. Press Skip for someone new.'); break;
    case 'keep_in_touch': keepTheirs = true; sysMsg('🤝 They want to keep in touch. Tap 🤝 if you agree too.'); maybeFriend(); break;
    case 'game_invite': showModal(`🎮 They invited you to play <b>${gameName(msg.game)}</b>.`, [
      ['Accept', () => { sendWs({ type: 'game_accept', game: msg.game }); startGame(msg.game, false); }],
      ['Decline', () => sendWs({ type: 'game_decline', game: msg.game })]]); break;
    case 'game_accept': startGame(msg.game, true); break;
    case 'game_decline': sysMsg('They declined the game.'); break;
    case 'game_move': onGameMove(msg.game, msg.move); break;
    case 'game_end': $('gameBox').hidden = true; sysMsg('Game ended.'); break;
    case 'call_request': {
      pendingCallKind = msg.kind;
      showModal(`${msg.kind === 'video' ? '🎥 Video' : '📞 Audio'} call request.<br>Only accept if you want to talk.`, [
        ['Accept', async () => { callKind = pendingCallKind; sendWs({ type: 'call_accept', kind: callKind }); await startPeer(false); }],
        ['Decline', () => sendWs({ type: 'call_decline' })]]);
      beep(); break;
    }
    case 'call_accept': callKind = msg.kind; startPeer(true); break;
    case 'call_decline': sysMsg('Call declined. You can keep chatting.'); $('callBox').hidden = true; break;
    case 'call_end': endCallLocal(false); sysMsg('Call ended. Back to chat.'); break;
    case 'signal': onSignal(msg.data); break;
    case 'system': sysMsg(msg.text); break;
  }
}

/* ---------- modal ---------- */
function showModal(html, buttons) {
  $('modalCard').innerHTML = `<div>${html}</div><div class="choices"></div>`;
  const box = $('modalCard').querySelector('.choices');
  buttons.forEach(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { $('modal').hidden = true; fn && fn(); }; box.appendChild(b); });
  $('modal').hidden = false;
}

/* ---------- WebRTC consent call ---------- */
async function getMedia(kind) {
  return navigator.mediaDevices.getUserMedia(kind === 'video' ? { audio: true, video: { facingMode: 'user' } } : { audio: true, video: false });
}
async function startPeer(isCaller) {
  try {
    localStream = await getMedia(callKind);
  } catch { sysMsg('Camera/microphone permission was not given, so the call cannot start.'); sendWs({ type: 'call_end' }); return; }
  $('callBox').hidden = false;
  $('localVideo').srcObject = localStream;
  $('localVideo').style.display = callKind === 'video' ? 'block' : 'none';
  $('remoteVideo').style.display = callKind === 'video' ? 'block' : 'none';
  $('callStatus').textContent = (callKind === 'video' ? '🎥 Video' : '📞 Audio') + ' call connecting…';
  pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
  pc.ontrack = ev => { $('remoteVideo').srcObject = ev.streams[0]; $('callStatus').textContent = (callKind === 'video' ? '🎥 Video' : '📞 Audio') + ' call connected'; inCall = true; };
  pc.onicecandidate = ev => { if (ev.candidate) sendWs({ type: 'signal', data: { candidate: ev.candidate } }); };
  pc.onconnectionstatechange = () => { if (['failed', 'disconnected', 'closed'].includes(pc.connectionState) && inCall) { sysMsg('Call connection ended.'); endCallLocal(false); } };
  if (isCaller) {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendWs({ type: 'signal', data: { sdp: pc.localDescription } });
  }
}
async function onSignal(data) {
  if (!data) return;
  if (!pc) await startPeer(false);
  if (!pc) return;
  if (data.sdp) {
    await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
    if (data.sdp.type === 'offer') {
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendWs({ type: 'signal', data: { sdp: pc.localDescription } });
    }
  } else if (data.candidate) {
    try { await pc.addIceCandidate(new RTCIceCandidate(data.candidate)); } catch {}
  }
}
function endCallLocal(notify) {
  if (notify) sendWs({ type: 'call_end' });
  inCall = false;
  if (pc) { try { pc.close(); } catch {} pc = null; }
  if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
  $('callBox').hidden = true;
  $('remoteVideo').srcObject = null; $('localVideo').srcObject = null;
}

/* ---------- games ---------- */
const gameName = g => ({ ttt: 'Tic-tac-toe', rps: 'Rock paper scissors', wyr: 'Would you rather', thisorthat: 'This or that' }[g] || g);
let game = null;
const WYR = [['Live by the sea', 'Live in the mountains'], ['Always be 10 minutes early', 'Always be 10 minutes late'], ['Fly like a bird', 'Swim like a fish'], ['Tea forever', 'Coffee forever'], ['Travel the past', 'Travel the future']];
const TOT = [['Morning', 'Night'], ['City', 'Village'], ['Book', 'Movie'], ['Rain', 'Sunshine'], ['Cats', 'Dogs']];

function startGame(kind, iAmHost) {
  game = { kind, host: iAmHost, board: Array(9).fill(''), myMark: iAmHost ? 'X' : 'O', turn: iAmHost, myPick: null, theirPick: null, round: 0 };
  renderGame();
  sysMsg(`🎮 ${gameName(kind)} started.`);
}
function renderGame() {
  const box = $('gameBox'); box.hidden = false;
  if (!game) { box.hidden = true; return; }
  if (game.kind === 'ttt') {
    box.innerHTML = `<b>Tic-tac-toe</b><div class="small">You are ${game.myMark}. ${game.turn ? 'Your turn' : 'Their turn'}</div>
      <div class="ttt">${game.board.map((c, i) => `<button data-i="${i}">${c}</button>`).join('')}</div>
      <button class="ghost" id="quitGame">Quit game</button>`;
    box.querySelectorAll('.ttt button').forEach(b => b.onclick = () => {
      const i = +b.dataset.i;
      if (!game.turn || game.board[i]) return;
      game.board[i] = game.myMark; game.turn = false;
      sendWs({ type: 'game_move', game: 'ttt', move: { i } });
      renderGame(); checkTtt();
    });
  } else if (game.kind === 'rps') {
    box.innerHTML = `<b>Rock paper scissors</b><div class="small">${game.myPick ? 'Waiting for them…' : 'Pick one'}</div>
      <div class="choices">${[['rock', '✊ Rock'], ['paper', '✋ Paper'], ['scissors', '✌️ Scissors']].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div>
      <button class="ghost" id="quitGame">Quit game</button>`;
    box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (game.myPick) return; game.myPick = b.dataset.v; sendWs({ type: 'game_move', game: 'rps', move: { pick: game.myPick } }); renderGame(); checkRps(); });
  } else {
    const list = game.kind === 'wyr' ? WYR : TOT;
    const q = list[game.round % list.length];
    box.innerHTML = `<b>${gameName(game.kind)}</b><div class="small">${game.myPick ? 'Waiting for them…' : 'Choose one'}</div>
      <div class="choices"><button data-v="0">${q[0]}</button><button data-v="1">${q[1]}</button></div>
      <button class="ghost" id="quitGame">Quit game</button>`;
    box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (game.myPick !== null && game.myPick !== undefined && game.picked) return; game.myPick = +b.dataset.v; game.picked = true; sendWs({ type: 'game_move', game: game.kind, move: { pick: game.myPick, round: game.round } }); renderGame(); checkChoice(); });
  }
  const q = $('quitGame'); if (q) q.onclick = () => { sendWs({ type: 'game_end', game: game.kind }); game = null; box.hidden = true; };
}
function winner(b) { const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]; for (const [a,c,d] of lines) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every(x => x) ? 'draw' : null; }
function checkTtt() { const w = winner(game.board); if (w) { sysMsg(w === 'draw' ? '🎮 Tic-tac-toe: draw!' : `🎮 Tic-tac-toe: ${w === game.myMark ? 'You win! 🎉' : 'They win.'}`); } }
function checkRps() {
  if (!game.myPick || !game.theirPick) return;
  const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  sysMsg(game.myPick === game.theirPick ? `🎮 Both picked ${game.myPick}: draw!` : beats[game.myPick] === game.theirPick ? `🎮 You: ${game.myPick}, them: ${game.theirPick}. You win! 🎉` : `🎮 You: ${game.myPick}, them: ${game.theirPick}. They win.`);
  game.myPick = game.theirPick = null; renderGame();
}
function checkChoice() {
  if (!game.picked || game.theirPick === null || game.theirPick === undefined) return;
  sysMsg(game.myPick === game.theirPick ? '🎮 You matched! Same choice.' : '🎮 Different choices — ask them why!');
  game.round++; game.myPick = null; game.theirPick = null; game.picked = false; renderGame();
}
function onGameMove(kind, move) {
  if (!game || game.kind !== kind) startGame(kind, false);
  if (kind === 'ttt' && move && typeof move.i === 'number') { game.board[move.i] = game.myMark === 'X' ? 'O' : 'X'; game.turn = true; renderGame(); checkTtt(); }
  else if (kind === 'rps' && move) { game.theirPick = move.pick; checkRps(); }
  else if (move) { game.theirPick = move.pick; checkChoice(); }
}

/* ---------- lists ---------- */
function renderFriends() {
  $('friendsList').innerHTML = friends.length ? friends.map(f => `<div class="listitem">${flag(f.country)} <b>${escapeHtml(f.nickname)}</b> · ${countryName(f.country)}<div class="small">Kept in touch ${new Date(f.at).toLocaleDateString()}</div></div>`).join('') : '<p class="small">No friends yet. Chat with someone and both tap 🤝.</p>';
}
function renderHistory() {
  $('historyList').innerHTML = history.length ? history.map(h => `<div class="listitem">${flag(h.country)} <b>${escapeHtml(h.nickname)}</b> · ${new Date(h.at).toLocaleString()}<div class="small">${h.messages.slice(-3).map(m => escapeHtml((m.from === 'me' ? 'You: ' : 'Them: ') + m.text)).join('<br>')}</div></div>`).join('') : '<p class="small">No saved chats yet.</p>';
}
function renderSettings() {
  $('meetSelect').value = settings.meet;
  $('showCountry').checked = settings.showCountry;
  $('saveHistory').checked = settings.saveHistory;
  $('sounds').checked = settings.sounds;
  $('darkMode').checked = settings.darkMode;
  $('passport').textContent = `Countries you have met: ${passport.length} ${passport.map(flag).join(' ')}`;
}
const escapeHtml = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- wiring ---------- */
$('startBtn').onclick = async () => {
  if (!$('ageCheck').checked) { alert('Please confirm you are 18 or older.'); return; }
  settings.nickname = $('nickname').value.trim();
  settings.country = $('countrySelect').value;
  saveSettings();
  show('chat');
  try { await findStranger(); } catch { sysMsg('Could not connect. Check your internet and press Skip.'); }
};
$('composer').onsubmit = e => {
  e.preventDefault();
  const text = $('msgInput').value.trim(); if (!text || !peer) return;
  bubble(text, true); sendWs({ type: 'chat', text }); $('msgInput').value = '';
  sendWs({ type: 'typing', typing: false });
};
let typingTimer;
$('msgInput').addEventListener('input', () => { sendWs({ type: 'typing', typing: true }); clearTimeout(typingTimer); typingTimer = setTimeout(() => sendWs({ type: 'typing', typing: false }), 1200); });
$('skipBtn').onclick = async () => { saveChatToHistory(); endCallLocal(true); show('chat'); try { await findStranger(); } catch {} };
$('backBtn').onclick = () => { saveChatToHistory(); endCallLocal(true); sendWs({ type: 'stop' }); peer = null; show('home'); };
$('gameBtn').onclick = () => { $('gameMenu').hidden = !$('gameMenu').hidden; };
document.querySelectorAll('#gameMenu button').forEach(b => b.onclick = () => {
  $('gameMenu').hidden = true;
  if (!peer) { sysMsg('Wait until you are matched with someone.'); return; }
  sendWs({ type: 'game_invite', game: b.dataset.game });
  sysMsg(`🎮 Invited them to play ${gameName(b.dataset.game)}…`);
});
$('audioBtn').onclick = () => { if (peer) { sendWs({ type: 'call_request', kind: 'audio' }); sysMsg('📞 Audio call requested. Waiting for them to accept…'); } };
$('videoBtn').onclick = () => { if (peer) { sendWs({ type: 'call_request', kind: 'video' }); sysMsg('🎥 Video call requested. Waiting for them to accept…'); } };
$('endCallBtn').onclick = () => { endCallLocal(true); sysMsg('Call ended. Back to chat.'); };
$('muteBtn').onclick = () => { if (localStream) { const t = localStream.getAudioTracks()[0]; if (t) { t.enabled = !t.enabled; $('muteBtn').textContent = t.enabled ? '🎙️ Mute' : '🔇 Unmute'; } } };
$('camBtn').onclick = () => { if (localStream) { const t = localStream.getVideoTracks()[0]; if (t) { t.enabled = !t.enabled; $('camBtn').textContent = t.enabled ? '📷 Camera off' : '📷 Camera on'; } } };
$('keepBtn').onclick = () => { keepMine = true; sendWs({ type: 'keep_in_touch' }); sysMsg('🤝 Keep-in-touch sent. If they agree too, they will be saved in Friends.'); maybeFriend(); };
$('reportBtn').onclick = () => {
  if (!peer) return;
  showModal('Report this person?<br>You will not be matched with them again.', [
    ['Report', () => { blocked.push(peer.peerId); store.set('blocked', blocked); saveChatToHistory(); endCallLocal(true); sendWs({ type: 'report' }); peer = null; setChatEnabled(false); }],
    ['Block only', () => { blocked.push(peer.peerId); store.set('blocked', blocked); saveChatToHistory(); endCallLocal(true); sendWs({ type: 'block' }); peer = null; setChatEnabled(false); }],
    ['Cancel', null]]);
};
$('shareBtn').onclick = async () => {
  const data = { title: 'HelloStranger', text: 'Chat with a random stranger. No sign-up!', url: location.href };
  try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(location.href); alert('Link copied. Send it to a friend!'); } } catch {}
};
$('clearHistory').onclick = () => { history = []; store.set('history', history); renderHistory(); };
$('backToChat').onclick = () => show(peer ? 'chat' : 'home');
$('meetSelect').onchange = e => { settings.meet = e.target.value; saveSettings(); };
$('showCountry').onchange = e => { settings.showCountry = e.target.checked; saveSettings(); };
$('saveHistory').onchange = e => { settings.saveHistory = e.target.checked; saveSettings(); };
$('sounds').onchange = e => { settings.sounds = e.target.checked; saveSettings(); };
$('darkMode').onchange = e => { settings.darkMode = e.target.checked; saveSettings(); applyTheme(); };

fillCountries(); applyTheme(); show('home');
connect().catch(() => {});
