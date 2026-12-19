'use strict';

// Short, distance-attenuated Web Audio cues. Use the audio clock, never the world RNG.
let soundEnabled = true,
  masterVolume = 0.7;
let nextAmbience = 0,
  nextBeat = 0,
  patternIndex = 0,
  motor = null;
function unlockAudio() {
  if (!soundEnabled) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {
    audio = null;
  }
}
addEventListener('pointerdown', unlockAudio, { passive: true });
addEventListener('keydown', unlockAudio);
function note(hz, end, duration, level, shape = 'sine', pan = 0, delay = 0) {
  if (!soundEnabled || !audio || audio.state !== 'running' || !masterVolume || level < 0.0001) return;
  const t = audio.currentTime + delay,
    osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.type = shape;
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + duration);
  gain.gain.setValueAtTime(0.00001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.00002, masterVolume * level), t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.00001, t + duration);
  osc.connect(gain);
  if (audio.createStereoPanner && pan) {
    const node = audio.createStereoPanner();
    node.pan.value = clamp(pan, -1, 1);
    gain.connect(node).connect(audio.destination);
  } else gain.connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration + 0.01);
}
function streetSound(type, source) {
  if (!soundEnabled || !audio || mode !== 'play') return;
  const here = position(),
    self = source === p || source === p.car;
  const falloff = self ? 1 : Math.max(0, 1 - dist(here, source) / 520) * (scene ? 0.22 : 1);
  if (!falloff) return;
  const playNote = (hz, end, sec, gain, shape = 'sine', delay = 0) =>
    note(hz, end, sec, gain * falloff, shape, self ? 0 : (source.x - here.x) / 360, delay);
  if (type === 'step') {
    const f = scene ? 230 : groundAt(p) === 'grass' ? 85 : groundAt(p) === 'paving' ? 154 : 112;
    playNote(f, 46, 0.073, 0.033, 'triangle');
  } else if (type === 'horn') {
    playNote(384, 379, 0.41, 0.055, 'triangle');
    playNote(488, 482, 0.36, 0.042, 'triangle');
  } else if (type === 'reel') {
    for (let i = 0; i < 4; i++) playNote(690 + i * 65, 270, 0.045, 0.024, 'triangle', i * 0.05);
  } else if (type === 'metal') {
    playNote(1160, 770, 0.11, 0.024, 'triangle');
    playNote(435, 315, 0.16, 0.026);
  } else if (type === 'can') {
    playNote(1308, 680, 0.16, 0.035);
    playNote(866, 550, 0.23, 0.022, 'triangle', 0.08);
  } else if (type === 'drum') {
    playNote(192, 48, 0.23, 0.075, 'triangle');
    playNote(640, 110, 0.06, 0.024);
  } else if (type === 'chime') {
    for (const [i, hz] of [659, 494, 554, 330].entries())
      playNote(hz, hz * 0.998, 1.26, 0.075, 'sine', i * 0.34);
  } else if (type === 'traffic') playNote(102, 62, 0.72, 0.013, 'triangle');
  else if (type === 'skid') playNote(632, 198, 0.17, 0.017, 'sawtooth');
  else if (type === 'ship') {
    playNote(247, 245, 1.65, 0.066);
    playNote(603, 602, 1, 0.03);
    playNote(1204, 1199, 0.45, 0.016);
  } else if (type === 'bell') {
    playNote(988, 988, 0.52, 0.027);
    playNote(660, 660, 0.43, 0.021, 'sine', 0.14);
  }
}
function silenceMotor() {
  if (!motor) return;
  motor.gain.gain.setTargetAtTime(0, audio.currentTime, 0.025);
  motor.osc.stop(audio.currentTime + 0.12);
  motor = null;
}
function updateSound() {
  if (!soundEnabled || mode !== 'play' || !audio || audio.state !== 'running' || !masterVolume) {
    silenceMotor();
    return;
  }
  const t = audio.currentTime;
  if (p.car && p.car.fuel) {
    if (!motor) {
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      osc.type = 'triangle';
      gain.gain.value = 0;
      osc.connect(gain).connect(audio.destination);
      osc.start();
      motor = { osc, gain };
    }
    const speed = Math.abs(p.car.speed);
    motor.osc.frequency.setTargetAtTime(48 + speed * 0.18 + (speed % 93) * 0.54, t, 0.06);
    motor.gain.gain.setTargetAtTime((0.019 + speed * 0.00008) * masterVolume, t, 0.04);
  } else silenceMotor();
  if (t >= nextAmbience) {
    nextAmbience = t + 0.64;
    coastalSound();
    nearbyVoices();
    const near = nearest(
      cars.filter(v => v.traffic && v.speed > 40),
      300,
      position()
    );
    if (near) streetSound('traffic', near);
    if (!scene) quarterAmbience();
    if (scene?.type === 'shop') note(144, 145, 0.6, 0.008, 'sine');
    if (!scene && blockId(p) === 0 && Math.floor(time * 1.5) % 7 === 0)
      streetSound('bell', { x: 197, y: 470 });
    if (p.car?.slip && Math.abs(p.car.speed) > 45) streetSound('skid', p);
  }
  if (life.street.station && !life.street.launch?.playback && t >= nextBeat) {
    const slow = life.street.station === 2,
      step = patternIndex++ % 16;
    nextBeat = t + (slow ? 0.39 : 0.27);
    const f = slow ? [196, 247, 294, 330, 392, 330, 294, 247] : [220, 330, 370, 440, 494, 440, 330, 277];
    note(f[step % 8], f[step % 8], 0.48, 0.024, 'sine', step % 2 ? 0.22 : -0.22);
    if (step % 4 === 0) note(f[step / 4] / 2, f[step / 4] / 2, 0.72, 0.046, 'triangle');
  }
}
function quarterAmbience() {
  const i = blockId(p),
    q = quarterKeys[i],
    phase = Math.floor(time * 1.5);
  if (phase % 3 === 0) {
    const alarm = nearest(
      cityEvents.filter(e => ['aid', 'raid', 'clash'].includes(e.type)),
      510,
      p
    );
    if (alarm) {
      const pan = (alarm.x - p.x) / 360,
        v = 0.024 * (1 - dist(alarm, p) / 510);
      note(530, 675, 0.5, v, 'sine', pan);
      note(675, 530, 0.48, v, 'sine', pan, 0.43);
    }
  }
  const site = placeByBlock.get(i) || cityPoint(blocks[i]),
    pan = (site.x - p.x) / 340;
  const volume = 0.027 * Math.max(0, 1 - dist(site, p) / 590);
  if (q === 'pier') {
    note(82 + Math.sin(time) * 12, 60, 0.78, volume * 0.8, 'triangle', pan);
    if (phase % 17 === 1) note(142, 139, 1.8, volume, 'triangle', pan);
  } else if (q === 'works' && minuteOfDay() >= 420 && minuteOfDay() < 1080 && phase % 6 === 0) {
    for (let j = 0; j < 3; j++) note(178, 65, 0.12, volume, 'square', pan, j * 0.18);
  } else if (q === 'homes' && partOfDay() !== 'night' && phase % 6 === 0) {
    note(1270, 1830, 0.18, volume * 0.67, 'sine', pan);
    note(1530, 1160, 0.14, volume * 0.58, 'sine', pan, 0.22);
  } else if (q === 'night' && isEvening() && !life.street.station) {
    const bass = [110, 147, 131, 165][phase % 4];
    note(bass, bass, 0.46, volume, 'triangle', pan);
  } else if (q === 'city' && phase % 11 === 1) {
    note(788, 788, 0.41, volume, 'sine', pan);
    note(652, 652, 0.43, volume, 'sine', pan, 0.19);
  }
}

let coastalNoise = null;
const heardVoices = new WeakSet();
function coastalSound() {
  const t = audio.currentTime,
    wet = harborRain(),
    pier = quarterKeys[blockId(position())] === 'pier';
  if (!coastalNoise || coastalNoise.sampleRate !== audio.sampleRate) {
    const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = buffer.getChannelData(0);
    // A private noise sequence cannot affect saved events, traffic or NPC decisions.
    let value = 12347;
    for (let i = 0; i < data.length; i++) {
      value = Math.imul(value, 16807) >>> 0;
      data[i] = value / 2147483648 - 1;
    }
    coastalNoise = buffer;
  }
  const wind = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    gain = audio.createGain();
  wind.buffer = coastalNoise;
  filter.type = 'bandpass';
  filter.frequency.value = wet ? 2150 : 320 + Math.sin(time * 0.8) * 70;
  filter.Q.value = 0.7;
  const volume = (wet ? 0.022 : pier ? 0.041 : 0.018) * (scene ? 0.16 : 1) * masterVolume;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.3);
  gain.gain.linearRampToValueAtTime(0, t + 0.95);
  wind.connect(filter).connect(gain).connect(audio.destination);
  wind.start(t);
}
function nearbyVoices() {
  for (const a of worldPeople()) {
    const phrase = a.speech;
    if (!phrase || a.dead || phrase.until <= time || heardVoices.has(phrase)) continue;
    const d = dist(a, p);
    if (d > 260) continue;
    heardVoices.add(phrase);
    const f = 150 + ((a.id * 37) % 125),
      pan = (a.x - p.x) / 265,
      volume = 0.018 * (1 - d / 260);
    for (let i = 0; i < Math.min(4, Math.ceil(phrase.text.length / 3)); i++) {
      const end = i % 2 ? f * 0.78 : f * 1.12;
      note(f, end, 0.105, volume, 'triangle', pan, i * 0.144);
      note(f * 2, end * 2, 0.09, volume * 0.36, 'sine', pan, i * 0.144);
    }
    break;
  }
}

// Twin ship horns answer a pair of brass bells an octave higher.
// A phone recording stays centred even far inland.
function harborNote(pitch, ship, source) {
  if (mode !== 'play' || (source && scene)) return;
  const gain = source ? Math.max(0, 1 - dist(p, source) / (ship ? 630 : 320)) : 0.7;
  const pan = source ? (source.x - p.x) / 330 : 0;
  const f = (pitch === '高' ? 330 : 220) * (ship ? 1 : 2);
  if (ship) {
    note(f * 0.94, f, 0.8, 0.077 * gain, 'triangle', pan);
    note(f * 1.49, f * 1.5, 0.66, 0.026 * gain, 'sine', pan, 0.04);
  } else {
    note(f, f * 0.998, 1.15, 0.061 * gain, 'sine', pan);
    note(f * 2.65, f * 2.61, 0.32, 0.019 * gain, 'sine', pan);
    note(f * 4, f * 3.98, 0.09, 0.012 * gain, 'triangle', pan);
  }
}
