/** Three beeps. The start of each, in seconds. */
const BEEPS = [0, 0.35, 0.7];
const BEEP_LENGTH = 0.25;

/** A sound that the browser holds back for longer than this many milliseconds is dropped. */
const MAX_WAIT = 1000;

/** Holds the end of the timer that rang last, for the other tabs. */
const STORAGE_KEY = "timer-rung";

export class TimerSound {
  private context: AudioContext | null = null;

  /** Call it when the user taps something, because browsers may block sound until then. */
  allow(): void {
    void this.resume();
  }

  /** Rings for a timer in one of the open tabs. Stays silent if the browser blocks sound. */
  ring(endsAt: number): void {
    const requested = Date.now();
    void this.resume().then((audio) => {
      // If sound is blocked, the wait ends at the next tap. That may be the one that removes the timer.
      if (!audio || Date.now() - requested >= MAX_WAIT) return;
      // All tabs get here at once, and each needs a moment to see what another one has stored. So they wait for
      // different times, the visible one less than the hidden ones.
      const delay = (document.hidden ? 400 : 0) + Math.random() * 400;
      setTimeout(() => {
        if (claim(endsAt)) beep(audio);
      }, delay);
    });
  }

  /** Waits until the browser allows sound. Null if it has none. */
  private async resume(): Promise<AudioContext | null> {
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== "running") await this.context.resume();
      return this.context;
    } catch {
      return null;
    }
  }
}

/** Whether no other tab has rung for the timer. Only a tab that can play the sound may ask. */
function claim(endsAt: number): boolean {
  try {
    if (localStorage.getItem(STORAGE_KEY) === String(endsAt)) return false;
    localStorage.setItem(STORAGE_KEY, String(endsAt));
  } catch {
    // Without storage the tabs have no timers in common.
  }
  return true;
}

function beep(audio: AudioContext): void {
  for (const offset of BEEPS) {
    const start = audio.currentTime + offset;
    const end = start + BEEP_LENGTH;
    const volume = audio.createGain();
    // Fading in and out avoids a click.
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.4, start + 0.02);
    volume.gain.setValueAtTime(0.4, end - 0.05);
    volume.gain.linearRampToValueAtTime(0, end);
    const tone = audio.createOscillator();
    tone.frequency.value = 880;
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(end);
  }
}
