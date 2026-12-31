/** Three beeps. The start of each, in seconds. */
const BEEPS = [0, 0.35, 0.7];
const BEEP_LENGTH = 0.25;

/** A sound that the browser holds back for longer than this many milliseconds is dropped. */
const MAX_WAIT = 1000;

export class TimerSound {
  private context: AudioContext | null = null;

  /** Call it when the user taps something, because browsers may block sound until then. */
  allow(): void {
    void this.resume();
  }

  /** Stays silent if the browser blocks sound. */
  play(): void {
    const requested = Date.now();
    void this.resume().then((audio) => {
      // If sound is blocked, the wait ends at the next tap. That may be the one that removes the timer.
      if (audio && Date.now() - requested < MAX_WAIT) beep(audio);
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
