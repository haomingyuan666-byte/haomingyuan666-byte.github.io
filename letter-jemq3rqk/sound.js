(function () {
  "use strict";

  // An original eight-bar phrase. Each event holds a beat offset and a MIDI pitch.
  const BARS = [
    [[0, 76], [1.5, 73], [2.25, 69], [3.25, 71]],
    [[.25, 74], [1.5, 78], [2.75, 73]],
    [[0, 71], [1.25, 69], [2.0, 66], [3.5, 73]],
    [[0, 76], [1.75, 74], [2.5, 69]],
    [[.5, 78], [1.25, 81], [2.25, 76], [3.25, 73]],
    [[0, 74], [1.5, 71], [2.5, 69], [3.5, 66]],
    [[.25, 73], [1.5, 78], [2.75, 76]],
    [[0, 74], [1.25, 71], [2.25, 69]]
  ];
  const ROOTS = [50, 54, 47, 45, 50, 55, 52, 45];
  const BEAT = .67;
  const EVENTS = [];
  BARS.forEach((bar, index) => {
    bar.forEach(([offset, pitch]) => EVENTS.push({ time: (index * 4 + offset) * BEAT, pitch, level: .135 }));
    EVENTS.push({ time: index * 4 * BEAT, pitch: ROOTS[index], level: .077 });
    EVENTS.push({ time: (index * 4 + 2.55) * BEAT, pitch: ROOTS[index] + 19, level: .046 });
  });
  EVENTS.sort((a, b) => a.time - b.time);
  const PERIOD = BARS.length * 4 * BEAT;

  window.createLetterSound = function (music) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const volume = typeof music.volume === "number" ? Math.min(1, Math.max(0, music.volume)) : .36;
    const file = music.mode === "file" && music.src ? new Audio(music.src) : null;
    const synthesized = music.mode === "music-box" && AudioContext;
    let context, mix, interval = 0, epoch = 0, cursor = 0, turn = 0;
    let started = false, muted = false, voicePlaying = false;
    if (file) { file.loop = true; file.volume = volume; file.preload = "none"; }

    function strike(pitch, when, level) {
      const frequency = 440 * Math.pow(2, (pitch - 69) / 12);
      const partials = [[1, 1, 1.55], [2.01, .22, .75], [3.98, .095, .31]];
      for (const [ratio, strength, decay] of partials) {
        const bell = context.createOscillator();
        const envelope = context.createGain();
        bell.frequency.value = frequency * ratio;
        envelope.gain.setValueAtTime(.0001, when);
        envelope.gain.exponentialRampToValueAtTime(level * strength, when + .009);
        envelope.gain.exponentialRampToValueAtTime(.0001, when + decay);
        bell.connect(envelope);
        envelope.connect(mix);
        bell.start(when);
        bell.stop(when + decay + .015);
      }
    }

    function schedule() {
      if (context.state !== "running") return;
      const now = context.currentTime;
      while (epoch + turn * PERIOD + EVENTS[cursor].time < now + .23) {
        const note = EVENTS[cursor];
        const when = epoch + turn * PERIOD + note.time;
        if (when >= now - .025) strike(note.pitch, Math.max(when, now + .003), note.level);
        cursor++;
        if (cursor === EVENTS.length) { cursor = 0; turn++; }
      }
    }

    function sync() {
      if (!started) return;
      const quiet = muted || document.hidden;
      const level = voicePlaying ? volume * .14 : volume;
      if (file) {
        file.volume = level;
        if (quiet) file.pause();
        else {
          const pending = file.play();
          if (pending) pending.catch(() => {});
        }
      }
      if (context) {
        mix.gain.setTargetAtTime(quiet ? 0 : level, context.currentTime, .08);
        if (quiet) {
          clearInterval(interval);
          interval = 0;
          if (context.state === "running") context.suspend().catch(() => {});
        } else {
          context.resume().then(() => {
            if (muted || document.hidden) return;
            if (!interval) interval = setInterval(schedule, 75);
            schedule();
          }).catch(() => {});
        }
      }
    }

    document.addEventListener("visibilitychange", sync);
    return {
      available: Boolean(file || synthesized),
      start() {
        if (started) return;
        started = true;
        if (synthesized) {
          try {
            context = new AudioContext();
            mix = context.createGain();
            mix.gain.value = muted ? 0 : volume;
            mix.connect(context.destination);
            epoch = context.currentTime + .12;
          } catch (_) { context = null; }
        }
        sync();
      },
      mute(value) { muted = value; sync(); },
      duck(value) { voicePlaying = value; sync(); }
    };
  };
}());
