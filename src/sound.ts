// Locally synthesized seamless ambient soundscapes, cabin chimes, and optional simulated announcements.
let context: AudioContext | undefined;
let musicTimer: ReturnType<typeof setInterval> | undefined;
const gains: GainNode[] = [];

export const tracks = [
  "Aircraft engine hum",
  "Cabin ventilation",
  "Gentle rain",
  "Brown noise",
  "White noise",
  "Relaxing ambience",
] as const;

const weights = [0.0085, 0.0024, 0.0038, 0.011, 0.0014, 0.018];

const chords = [
  [130.81, 196.0, 246.94, 293.66], // Cmaj9
  [110.0, 164.81, 220.0, 261.63], // Am7
  [87.31, 130.81, 174.61, 220.0], // Fmaj7
  [98.0, 146.83, 196.0, 246.94], // G6
];

function startPad(ctx: AudioContext, destination: GainNode) {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 520;
  filter.Q.value = 0.7;
  filter.connect(destination);

  let step = 0;
  const playChord = () => {
    const now = ctx.currentTime;
    const notes = chords[step++ % chords.length];
    for (const hz of notes) {
      const osc = ctx.createOscillator();
      const voice = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(hz, now);
      voice.gain.setValueAtTime(0.0001, now);
      voice.gain.linearRampToValueAtTime(0.055, now + 2.8);
      voice.gain.exponentialRampToValueAtTime(0.0001, now + 9.2);
      osc.connect(voice);
      voice.connect(filter);
      osc.start(now);
      osc.stop(now + 9.4);
    }
  };
  playChord();
  musicTimer = setInterval(playChord, 7800);
}

export function mix(levels: number[], enabled: boolean) {
  if (!context && !enabled) return;
  if (!context) {
    const ctx = (context = new AudioContext());
    tracks.forEach((_, i) => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(ctx.destination);
      gains.push(gain);

      if (i === 5) {
        startPad(ctx, gain);
        return;
      }

      const filter = ctx.createBiquadFilter();
      filter.type = i === 1 || i === 2 ? "bandpass" : "lowpass";
      filter.frequency.value = [105, 420, 1180, 95, 6500][i];
      if (i === 2) filter.Q.value = 0.42;
      filter.connect(gain);

      const len = ctx.sampleRate * 12;
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = b.getChannelData(0);
      let last = 0;
      for (let j = 0; j < len; j++) {
        const white = Math.random() * 2 - 1;
        if (i === 3) {
          last = (last + 0.02 * white) / 1.02;
          data[j] = last * 3.2;
        } else if (i === 2) {
          const swell = 0.72 + 0.28 * Math.sin((j / len) * Math.PI * 2);
          data[j] = white * swell;
        } else {
          data[j] = white;
        }
      }
      // Seamless circular edge crossfade to remove any audible loop click
      const fade = Math.min(2048, Math.floor(len * 0.02));
      for (let k = 0; k < fade; k++) {
        const t = k / fade;
        const tail = data[len - fade + k];
        data[k] = data[k] * t + tail * (1 - t);
      }

      const src = ctx.createBufferSource();
      src.buffer = b;
      src.loop = true;
      src.connect(filter);
      src.start();

      if (i === 0) {
        for (const hz of [62, 63.4, 124]) {
          const osc = ctx.createOscillator();
          const v = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = hz;
          v.gain.value = 0.05;
          osc.connect(v);
          v.connect(gain);
          osc.start();
        }
      }
    });
  }
  if (enabled && context.state === "suspended") void context.resume();
  const ctx = context;
  gains.forEach((g, i) =>
    g.gain.setTargetAtTime(
      enabled ? (levels[i] ?? 0) * (weights[i] ?? 0) : 0,
      ctx.currentTime,
      0.35,
    ),
  );
}

export function chime(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = (context ??= new AudioContext());
    if (ctx.state === "suspended") void ctx.resume();
    [587.33, 783.99].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.24;
      osc.type = "sine";
      osc.frequency.setValueAtTime(hz, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.045, at + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.82);
    });
  } catch {}
}

export function announce(
  phase: "takeoff" | "cruise" | "arrival",
  info: { from: string; to: string },
  enabled: boolean,
) {
  if (!enabled || typeof window === "undefined") return;
  chime(true);
  if (!("speechSynthesis" in window)) return;
  const text =
    phase === "takeoff"
      ? `Cabin crew, doors to automatic. Welcome aboard WanderBound service from ${info.from} to ${info.to}. Settle in for your study session.`
      : phase === "cruise"
        ? `We have reached cruising altitude en route to ${info.to}. Enjoy your flight and stay focused.`
        : `Welcome to ${info.to}. Your study session is complete. Thank you for travelling with WanderBound.`;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.92;
    utter.pitch = 0.98;
    utter.volume = 0.65;
    setTimeout(() => {
      try {
        window.speechSynthesis.speak(utter);
      } catch {}
    }, 520);
  } catch {}
}

export function stopAnnouncements() {
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window)
      window.speechSynthesis.cancel();
  } catch {}
  if (musicTimer && !context) {
    clearInterval(musicTimer);
    musicTimer = undefined;
  }
}
