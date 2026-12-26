export const noticeSounds = ["none", "soft", "clear"] as const;
export type NoticeSound = (typeof noticeSounds)[number];

interface Chime {
  notes: readonly number[];
  peak: number;
}

const chimes: Record<Exclude<NoticeSound, "none">, Chime> = {
  soft: { notes: [523.25, 659.25], peak: 0.06 },
  clear: { notes: [659.25, 880, 1174.66], peak: 0.16 },
};

const noteSpacingSeconds = 0.11;
const noteLengthSeconds = 0.32;
const attackSeconds = 0.012;
const silence = 0.0001;

let shared: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (shared === null && typeof AudioContext !== "undefined") {
    shared = new AudioContext();
  }
  return shared;
}

export async function playNoticeSound(sound: NoticeSound): Promise<void> {
  const context = sound === "none" ? null : audioContext();
  if (context === null || sound === "none") {
    return;
  }
  await context.resume();
  const { notes, peak } = chimes[sound];
  notes.forEach((frequency, index) => {
    playNote(context, frequency, peak, context.currentTime + index * noteSpacingSeconds);
  });
}

function playNote(context: AudioContext, frequency: number, peak: number, at: number) {
  const tone = context.createOscillator();
  const volume = context.createGain();
  tone.frequency.value = frequency;
  volume.gain.setValueAtTime(silence, at);
  volume.gain.exponentialRampToValueAtTime(peak, at + attackSeconds);
  volume.gain.exponentialRampToValueAtTime(silence, at + noteLengthSeconds);
  tone.connect(volume).connect(context.destination);
  tone.start(at);
  tone.stop(at + noteLengthSeconds);
}
