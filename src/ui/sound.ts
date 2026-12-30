let audio: AudioContext | undefined;

/** The clatter of dice on a table: every knock is a click of noise and a short woody tone. */
export function clatterWave(dice: number, seconds: number, rate: number): Float32Array<ArrayBuffer> {
  const wave = new Float32Array(Math.ceil((seconds + .1) * rate));
  const knock = (at: number, loud: number) => {
    const start = Math.floor(at * rate), tone = 230 + Math.random() * 170, ring = 1900 + Math.random() * 2200;
    // A ringing filter struck by noise: two steps of memory are all it needs.
    const r = Math.exp(-Math.PI * ring / 2.5 / rate), k = 2 * r * Math.cos(2 * Math.PI * ring / rate);
    let a = 0, b = 0;
    for (let i = 0; i < .07 * rate && start + i < wave.length; i++) {
      const t = i / rate, click = t < .03 ? (Math.random() * 2 - 1) * (1 - t / .03) ** 3 : 0, now = click + k * a - r * r * b;
      b = a; a = now;
      wave[start + i] += loud * (now * .22 + Math.sin(2 * Math.PI * tone * t * (1 - 3 * t)) * Math.exp(-t * 90) * .3);
    }
  };
  // Each bounce is lower and sooner than the one before, and the last ones fall as the die comes to rest.
  for (let d = 0; d < dice; d++) for (let t = Math.random() * .06, gap = .15 + Math.random() * .05, loud = 1; t < seconds && gap > .02; t += gap, gap *= .84, loud *= .82) knock(t, loud * (.7 + Math.random() * .3));
  const peak = wave.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return wave.map(v => v / peak * .5);
}

/** Made as one recording and played once. A graph with a node for every knock could crash Chrome. */
export function clatter(dice: number, seconds: number) {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const wave = clatterWave(dice, seconds, audio.sampleRate), sound = audio.createBuffer(1, wave.length, audio.sampleRate), player = audio.createBufferSource();
    sound.copyToChannel(wave, 0);
    player.buffer = sound;
    player.connect(audio.destination);
    player.start();
  } catch { /* No sound here. The game goes on. */ }
}
