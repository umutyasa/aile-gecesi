// Sesli sohbet: odadaki oyuncular arasında doğrudan (WebRTC) ses bağlantısı. Sinyalleşme Firebase üzerinden.
// rooms/{kod}/voice/{pid}        : sesliye katılanlar
// rooms/{kod}/rtc/{alıcı}/{push}  : teklif / cevap / ICE mesajları
import { db } from './db.js';

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
const V = {
  on: false,
  muted: false,
  stream: null,
  peers: {},
  subs: [],
  code: null,
  me: null,
  talking: {},
  onChange: null,
};
const path = p => `rooms/${V.code}/${p}`;
let audioBox = null,
  actx = null,
  meterTimer = null;

export const voiceState = () => ({ on: V.on, muted: V.muted, members: V.members || {}, talking: V.talking });

export async function voiceJoin(code, me, onChange) {
  if (V.on) return true;
  try {
    V.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
  } catch (e) {
    throw new Error(
      e?.name === 'NotAllowedError'
        ? 'Mikrofon izni verilmedi. Ayarlardan uygulamaya mikrofon izni ver.'
        : 'Mikrofon açılamadı.',
    );
  }
  Object.assign(V, { on: true, muted: false, code, me, onChange, peers: {}, talking: {} });
  audioBox ||= Object.assign(document.body.appendChild(document.createElement('div')), {
    id: 'voicebox',
    hidden: true,
  });
  db.set(path(`voice/${me}`), { at: Date.now(), m: 0 });
  db.onDisconnect(path(`voice/${me}`));
  db.onDisconnect(path(`rtc/${me}`));
  V.subs.push(
    db.on(path('voice'), members => {
      V.members = members || {};
      syncPeers();
      V.onChange?.();
    }),
  );
  V.subs.push(
    db.onAdded(path(`rtc/${me}`), (k, msg) => {
      db.remove(path(`rtc/${me}/${k}`));
      if (msg) handle(msg);
    }),
  );
  watch(me, V.stream);
  return true;
}

export function voiceLeave() {
  if (!V.on) return;
  V.subs.forEach(f => f());
  V.subs = [];
  Object.keys(V.peers).forEach(closePeer);
  V.stream?.getTracks().forEach(t => t.stop());
  db.remove(path(`voice/${V.me}`));
  db.remove(path(`rtc/${V.me}`));
  clearInterval(meterTimer);
  meterTimer = null;
  meters.clear();
  Object.assign(V, { on: false, stream: null, members: {}, talking: {} });
  paintTalking();
  V.onChange?.();
}

export function voiceMute(m = !V.muted) {
  V.muted = m;
  V.stream?.getAudioTracks().forEach(t => (t.enabled = !m));
  if (V.on) db.set(path(`voice/${V.me}/m`), m ? 1 : 0);
  V.onChange?.();
}

function syncPeers() {
  const ids = Object.keys(V.members || {}).filter(p => p !== V.me);
  ids.forEach(p => {
    if (!V.peers[p] && V.me < p) connect(p, true);
  });
  Object.keys(V.peers).forEach(p => {
    if (!ids.includes(p)) closePeer(p);
  });
}

function makePeer(p) {
  const pc = new RTCPeerConnection({ iceServers: ICE });
  V.stream.getTracks().forEach(t => pc.addTrack(t, V.stream));
  pc.onicecandidate = e => e.candidate && send(p, { t: 'ice', c: e.candidate.toJSON() });
  pc.ontrack = e => {
    let a = document.getElementById('va-' + p);
    if (!a) {
      a = document.createElement('audio');
      a.id = 'va-' + p;
      a.autoplay = true;
      a.playsInline = true;
      audioBox.appendChild(a);
    }
    a.srcObject = e.streams[0];
    a.play?.().catch(() => {});
    watch(p, e.streams[0]);
  };
  pc.onconnectionstatechange = () => {
    if (['failed', 'closed'].includes(pc.connectionState)) {
      closePeer(p);
      if (V.on && V.members?.[p] && V.me < p) setTimeout(() => connect(p, true), 1500);
    }
  };
  V.peers[p] = { pc, queue: [] };
  return pc;
}

async function connect(p, initiator) {
  const pc = makePeer(p);
  if (!initiator) return pc;
  const offer = await pc.createOffer({ offerToReceiveAudio: true });
  await pc.setLocalDescription(offer);
  send(p, { t: 'offer', sdp: offer.sdp });
  return pc;
}

async function handle(msg) {
  const p = msg.from;
  if (!p || !V.on) return;
  try {
    if (msg.t === 'offer') {
      if (V.peers[p]) closePeer(p);
      const pc = await connect(p, false);
      await pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      send(p, { t: 'answer', sdp: ans.sdp });
      flush(p);
    } else if (msg.t === 'answer') {
      await V.peers[p]?.pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp });
      flush(p);
    } else if (msg.t === 'ice') {
      const peer = V.peers[p];
      if (!peer) return;
      if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(msg.c);
      else peer.queue.push(msg.c);
    }
  } catch (e) {
    console.warn('ses', e);
  }
}
function flush(p) {
  const peer = V.peers[p];
  if (!peer) return;
  peer.queue.forEach(c => peer.pc.addIceCandidate(c).catch(() => {}));
  peer.queue = [];
}
function send(to, m) {
  db.push(path(`rtc/${to}`), { ...m, from: V.me });
}
function closePeer(p) {
  V.peers[p]?.pc.close();
  delete V.peers[p];
  document.getElementById('va-' + p)?.remove();
  meters.delete(p);
  delete V.talking[p];
}

// konuşma göstergesi: ses seviyesi ölçülür, konuşanın adı parlar (DOM eşitleyiciden bağımsız bir stil ile)
const meters = new Map();
function watch(p, stream) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const src = actx.createMediaStreamSource(stream),
      an = actx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    meters.set(p, { an, buf: new Uint8Array(an.fftSize) });
    meterTimer ||= setInterval(tickMeters, 150);
  } catch {}
}
function tickMeters() {
  let changed = false;
  for (const [p, m] of meters) {
    m.an.getByteTimeDomainData(m.buf);
    let s = 0;
    for (const v of m.buf) s += (v - 128) ** 2;
    const lvl = Math.sqrt(s / m.buf.length);
    const t = lvl > 6 && !(p === V.me && V.muted);
    if (!!V.talking[p] !== t) {
      V.talking[p] = t;
      changed = true;
    }
  }
  if (changed) paintTalking();
}
function paintTalking() {
  let st = document.getElementById('talkstyle');
  if (!st) {
    st = document.createElement('style');
    st.id = 'talkstyle';
    document.head.appendChild(st);
  }
  st.textContent = Object.entries(V.talking)
    .filter(([, t]) => t)
    .map(
      ([p]) =>
        `.players [data-k="${CSS.escape(p)}"]{box-shadow:0 0 0 3px #5be39a,0 0 14px #5be39a;transform:scale(1.05)}`,
    )
    .join('\n');
}
