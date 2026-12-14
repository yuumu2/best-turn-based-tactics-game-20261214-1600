const voices = {
  strike: [[196, 0, 0.17], [392, 0, 0.11]],
  crash: [[98, 0, 0.42], [263, 0, 0.27], [417, 0.022, 0.19]],
  echo: [[523, 0, 0.23], [659, 0.07, 0.22], [784, 0.14, 0.31]],
  click: [[660, 0, 0.07]],
};

export function createAudio() {
  let context;
  let master;
  let muted = false;

  function play(name) {
    if (muted || !voices[name]) return;
    const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioContext) return;
    context ??= new AudioContext();
    if (!master) {
      master = context.createGain();
      master.connect(context.destination);
    }
    if (context.state === "suspended") void context.resume().catch(() => {});
    for (const [frequency, delay, duration] of voices[name]) {
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = name === "crash" ? "triangle" : "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.075, start + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration);
    }
  }

  return {
    play,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.setValueAtTime(muted ? 0 : 1, context.currentTime);
      return muted;
    },
  };
}
