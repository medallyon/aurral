import type { LoungeControl } from "../../../lib/lounge.ts";

type ControllableAudio = {
  currentTrack: { entryId: string } | null;
  isPlaying: boolean;
  togglePlayPause: () => void;
  playNext: () => void;
};

const CONTROL_PHRASES: Record<LoungeControl["action"], string> = {
  pause: "paused playback",
  resume: "resumed playback",
  skip: "skipped the track",
};

export function applyLoungeControl(audio: ControllableAudio, control: LoungeControl): boolean {
  if (audio.currentTrack?.entryId !== control.entryId) return false;
  if (control.action === "skip") audio.playNext();
  else if ((control.action === "pause") === audio.isPlaying) audio.togglePlayPause();
  return true;
}

export const describeLoungeControl = (control: LoungeControl) =>
  `${control.by} ${CONTROL_PHRASES[control.action]}.`;
