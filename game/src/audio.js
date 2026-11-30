// Sound: tiny synthesized effects with WebAudio, no audio files and no
// network. Created lazily on the first key or click, so the page never
// needs an audio permission gesture it did not get.
let ctx = null;

export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Sound is garnish; a failed blip never stops the game.
  }
}

function noiseBurst(dur, gain) {
  if (!ctx) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(amp);
    amp.connect(ctx.destination);
    src.start();
  } catch {
    // See above.
  }
}

export function playEventSound(type) {
  if (!ctx) return;
  if (type === 'chop' || type === 'chip') noiseBurst(0.09, 0.22);
  else if (type === 'pick') tone(660, 0.12, 'sine', 0.12, 990);
  else if (type === 'eat') tone(300, 0.14, 'triangle', 0.14, 520);
  else if (type === 'swing') noiseBurst(0.07, 0.1);
  else if (type === 'hit') {
    noiseBurst(0.12, 0.28);
    tone(140, 0.14, 'square', 0.1, 70);
  } else if (type === 'bite') tone(220, 0.25, 'sawtooth', 0.16, 90);
  else if (type === 'build' || type === 'stoke') tone(180, 0.2, 'triangle', 0.14, 320);
  else if (type === 'cook') tone(440, 0.3, 'sine', 0.1, 660);
  else if (type === 'wolfDown') tone(320, 0.4, 'sawtooth', 0.14, 60);
}
