/**
 * One voice at a time, across the whole app. Every recording that speaks,
 * a host's intro or a line of Finn's, claims the voice before it plays, and
 * whatever was talking stops. Two characters talking over each other is the
 * one thing nobody can follow.
 */
let current: HTMLAudioElement | null = null;

export function claimVoice(audio: HTMLAudioElement): void {
  if (current && current !== audio) current.pause();
  current = audio;
}
