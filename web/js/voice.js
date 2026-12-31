// Sesli sohbet: odadaki oyuncular arasında doğrudan (WebRTC) ses bağlantısı. Tanışma mesajları Firebase üzerinden.
// oda/{kod}/ses/{kimlik}         : sesliye katılanlar (herkes görür)
// oda/{kod}/rtc/{alıcı}/{mesaj}  : teklif / cevap / adres mesajları (yalnız alıcısı okur)
// Yalnız oyuncu listesinde görünen kişilerle bağlantı kurulur: gizli dinleyici olamaz.
import { db } from './db.js';
import { app, me } from './durum.js';
import { yol, pidOf } from './oda.js';

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
const V = { on: false, muted: false, stream: null, uye: {}, peers: {}, subs: [], talking: {}, onChange: null };
let audioBox = null,
  actx = null,
  meterTimer = null;

/** members: oyundaki kısa kimliğe göre { [pid]: { m: sessiz mi } } */
export const voiceState = () => ({
  on: V.on,
  muted: V.muted,
  members: Object.fromEntries(Object.entries(V.uye).map(([u, x]) => [pidOf(u), x])),
  talking: V.talking,
});
const gorunur = u => !!app.S?.players[pidOf(u)];

export const SESLI_KOD = 17; // mikrofon izni bu APK sürümüyle geldi
/** Mikrofon neden açılmadı: çözüm eski uygulamada, uygulamada ve tarayıcıda farklıdır */
export function mikrofonHatasi(ad, kod = +window.AndroidApp?.versionCode?.() || 0) {
  if (kod && kod < SESLI_KOD) return 'Bu eski sürümde sesli sohbet yok. Ana sayfadaki karttan uygulamayı güncelle.';
  if (ad === 'NotAllowedError')
    return kod
      ? 'Mikrofon izni kapalı. Telefonun Ayarlar, Uygulamalar, Aile Gecesi, İzinler bölümünden Mikrofon’u aç.'
      : 'Mikrofon izni kapalı. Adres çubuğunun solundaki simgeye dokunup Mikrofon’a izin ver.';
  if (ad === 'NotFoundError') return 'Bu cihazda mikrofon bulunamadı.';
  if (ad === 'NotReadableError') return 'Mikrofonu başka bir uygulama kullanıyor. Onu kapatıp tekrar dene.';
  return 'Mikrofon açılamadı, tekrar dene.';
}

/** Sesli listeye yazılır; bağlantı koparsa sunucu listeden siler */
function kaydol() {
  const p = yol('ses/' + me.uid);
  db.onDisconnect(p)?.catch?.(() => {});
  return db.set(p, { m: V.muted ? 1 : 0, t: db.TS });
}
export async function voiceJoin(onChange) {
  if (V.on) return true;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
  } catch (e) {
    throw new Error(mikrofonHatasi(e?.name));
  }
  const birak = () => stream.getTracks().forEach(t => t.stop());
  if (!app.code || V.on) return birak();
  Object.assign(V, { on: true, muted: false, stream, onChange, peers: {}, talking: {}, uye: {} });
  audioBox ||= Object.assign(document.body.appendChild(document.createElement('div')), {
    id: 'voicebox',
    hidden: true,
  });
  try {
    await db.remove(yol('rtc/' + me.uid));
    await kaydol();
  } catch {
    birak();
    V.on = false;
    throw new Error('Sesli sohbete girilemedi, tekrar dene.');
  }
  if (!V.on) return; // bu sırada odadan çıkılmış
  V.subs.push(
    db.on(yol('ses'), m => {
      V.uye = m || {};
      if (!V.uye[me.uid] && app.online) kaydol().catch(() => {}); // bağlantı kopup geldi: listeye yeniden yazıl
      syncPeers();
      V.onChange?.();
    }),
  );
  V.subs.push(
    db.onAdded(yol('rtc/' + me.uid), (k, m) => {
      db.remove(yol(`rtc/${me.uid}/${k}`)).catch(() => {});
      let d = null;
      try {
        d = JSON.parse(m.d);
      } catch {}
      if (d) handle(m.f, d);
    }),
  );
  const saat = setInterval(syncPeers, 3000);
  V.subs.push(() => clearInterval(saat));
  watch(me.uid, stream);
  return true;
}

export function voiceLeave() {
  if (!V.on) return;
  V.on = false;
  V.subs.forEach(f => f());
  V.subs = [];
  Object.keys(V.peers).forEach(closePeer);
  V.stream?.getTracks().forEach(t => t.stop());
  db.remove(yol('ses/' + me.uid)).catch(() => {});
  db.remove(yol('rtc/' + me.uid)).catch(() => {});
  clearInterval(meterTimer);
  meterTimer = null;
  meters.clear();
  Object.assign(V, { stream: null, uye: {}, talking: {} });
  paintTalking();
  V.onChange?.();
}

export function voiceMute(m = !V.muted) {
  V.muted = m;
  V.stream?.getAudioTracks().forEach(t => (t.enabled = !m));
  if (V.on) db.set(yol(`ses/${me.uid}/m`), m ? 1 : 0).catch(() => {});
  V.onChange?.();
}

function syncPeers() {
  if (!V.on) return;
  const ids = Object.keys(V.uye).filter(u => u !== me.uid && gorunur(u));
  ids.forEach(u => {
    if (!V.peers[u] && me.uid < u) connect(u, true);
  });
  Object.keys(V.peers).forEach(u => {
    if (!ids.includes(u)) closePeer(u);
  });
}

function makePeer(u) {
  const pc = new RTCPeerConnection({ iceServers: ICE });
  V.stream.getTracks().forEach(t => pc.addTrack(t, V.stream));
  pc.onicecandidate = e => e.candidate && send(u, { t: 'ice', c: e.candidate.toJSON() });
  pc.ontrack = e => {
    let a = document.getElementById('va-' + u);
    if (!a) {
      a = document.createElement('audio');
      a.id = 'va-' + u;
      a.autoplay = true;
      a.playsInline = true;
      audioBox.appendChild(a);
    }
    a.srcObject = e.streams[0];
    a.play?.().catch(() => {});
    watch(u, e.streams[0]);
  };
  pc.onconnectionstatechange = () => {
    if (['failed', 'closed'].includes(pc.connectionState) && V.peers[u]?.pc === pc) {
      closePeer(u);
      if (V.on && V.uye[u] && me.uid < u) setTimeout(() => V.on && !V.peers[u] && gorunur(u) && connect(u, true), 1500);
    }
  };
  V.peers[u] = { pc, queue: [] };
  return pc;
}

async function connect(u, initiator) {
  const pc = makePeer(u);
  if (!initiator) return pc;
  const offer = await pc.createOffer({ offerToReceiveAudio: true });
  await pc.setLocalDescription(offer);
  send(u, { t: 'offer', sdp: offer.sdp });
  return pc;
}

async function handle(u, msg) {
  if (!V.on || !V.uye[u] || !gorunur(u)) return; // listede görünmeyen kimseyle bağlantı kurulmaz
  try {
    if (msg.t === 'offer') {
      if (V.peers[u]) closePeer(u);
      const pc = await connect(u, false);
      await pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      send(u, { t: 'answer', sdp: ans.sdp });
      flush(u);
    } else if (msg.t === 'answer') {
      await V.peers[u]?.pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp });
      flush(u);
    } else if (msg.t === 'ice') {
      const peer = V.peers[u];
      if (!peer) return;
      if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(msg.c);
      else peer.queue.push(msg.c);
    }
  } catch (e) {
    console.warn('ses', e);
  }
}
function flush(u) {
  const peer = V.peers[u];
  if (!peer) return;
  peer.queue.forEach(c => peer.pc.addIceCandidate(c).catch(() => {}));
  peer.queue = [];
}
function send(u, m) {
  if (V.on) db.push(yol('rtc/' + u), { f: me.uid, d: JSON.stringify(m) }).catch(() => {});
}
function closePeer(u) {
  V.peers[u]?.pc.close();
  delete V.peers[u];
  document.getElementById('va-' + u)?.remove();
  meters.delete(u);
  delete V.talking[pidOf(u)];
}

// konuşma göstergesi: ses seviyesi ölçülür, konuşanın adı parlar (DOM eşitleyiciden bağımsız bir stil ile)
const meters = new Map();
function watch(u, stream) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const src = actx.createMediaStreamSource(stream),
      an = actx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    meters.set(u, { an, buf: new Uint8Array(an.fftSize) });
    meterTimer ||= setInterval(tickMeters, 150);
  } catch {}
}
function tickMeters() {
  let changed = false;
  for (const [u, m] of meters) {
    m.an.getByteTimeDomainData(m.buf);
    let s = 0;
    for (const v of m.buf) s += (v - 128) ** 2;
    const t = Math.sqrt(s / m.buf.length) > 6 && !(u === me.uid && V.muted),
      p = pidOf(u);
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
