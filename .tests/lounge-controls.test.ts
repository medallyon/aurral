import assert from "node:assert/strict";
import { afterAll, describe, it } from "vite-plus/test";
import type { LoungeControl } from "../lib/lounge.ts";
import { applyLoungeControl } from "../frontend/src/utils/loungeControls.ts";
import { cleanupIsolatedState, setupIsolatedBackend } from "./helpers/backendTestHarness.ts";

const [paths] = await setupIsolatedBackend("lounge-controls-test");
const { createLoungeManager, LoungeError } = await import("../backend/services/loungeService.ts");

afterAll(async () => {
  await cleanupIsolatedState(paths);
});

function hostedLounge() {
  const sent: Array<{ hostUserId: number; control: LoungeControl }> = [];
  const manager = createLoungeManager({
    buildInviteUrl: (token) => `https://aurral.org/l/inst123456789012/${token}`,
    isLocalTrackPlayable: () => true,
    onSendHostControl: (hostUserId, control) => sent.push({ hostUserId, control }),
  });
  const lounge = manager.createLounge({
    hostUserId: 1,
    hostName: "Lee",
    playback: {
      currentTrack: {
        entryId: "q1",
        title: "Weird Fishes",
        artist: "Radiohead",
        album: "In Rainbows",
        libraryTrackId: 10,
        libraryAlbumId: 20,
      },
      isPlaying: true,
      positionMs: 0,
    },
    queue: [],
  });
  manager.joinAsUser(lounge.id, { userId: 2, name: "Sam" });
  return { manager, lounge, sent };
}

const isLoungeError = (status: number, code: string) => (error: unknown) =>
  error instanceof LoungeError && error.status === status && error.code === code;

describe("lounge listener controls", () => {
  it("forwards a listener's control to the host with the listener's name", () => {
    const { manager, lounge, sent } = hostedLounge();
    manager.controlAsUser(lounge.id, 2, { action: "pause", entryId: "q1" });
    assert.deepEqual(sent, [
      {
        hostUserId: 1,
        control: { loungeId: lounge.id, action: "pause", entryId: "q1", by: "Sam" },
      },
    ]);
  });

  it("refuses controls when the host turned off listener control", () => {
    const { manager, lounge, sent } = hostedLounge();
    manager.updateSettings(lounge.id, 1, { guestQueueEnabled: false });
    assert.throws(
      () => manager.controlAsUser(lounge.id, 2, { action: "skip", entryId: "q1" }),
      isLoungeError(403, "controls_locked"),
    );
    assert.equal(sent.length, 0);
  });

  it("refuses non-members and controls for a track the host already left", () => {
    const { manager, lounge, sent } = hostedLounge();
    assert.throws(
      () => manager.controlAsUser(lounge.id, 3, { action: "skip", entryId: "q1" }),
      isLoungeError(403, "not_in_lounge"),
    );
    assert.throws(
      () => manager.controlAsUser(lounge.id, 2, { action: "skip", entryId: "q0" }),
      isLoungeError(409, "track_changed"),
    );
    assert.equal(sent.length, 0);
  });
});

describe("applyLoungeControl", () => {
  const control = (action: LoungeControl["action"], entryId = "q1"): LoungeControl => ({
    loungeId: "l1",
    action,
    entryId,
    by: "Sam",
  });

  function fakeAudio(isPlaying: boolean) {
    const calls: string[] = [];
    return {
      calls,
      audio: {
        currentTrack: { entryId: "q1" },
        isPlaying,
        togglePlayPause: () => calls.push("toggle"),
        playNext: () => calls.push("next"),
      },
    };
  }

  it("pauses, resumes and skips only when it changes playback", () => {
    const playing = fakeAudio(true);
    assert.equal(applyLoungeControl(playing.audio, control("pause")), true);
    assert.equal(applyLoungeControl(playing.audio, control("resume")), true);
    assert.equal(applyLoungeControl(playing.audio, control("skip")), true);
    assert.deepEqual(playing.calls, ["toggle", "next"]);

    const paused = fakeAudio(false);
    applyLoungeControl(paused.audio, control("resume"));
    applyLoungeControl(paused.audio, control("pause"));
    assert.deepEqual(paused.calls, ["toggle"]);
  });

  it("ignores a control aimed at a track that is no longer playing", () => {
    const { audio, calls } = fakeAudio(true);
    assert.equal(applyLoungeControl(audio, control("skip", "q0")), false);
    assert.deepEqual(calls, []);
  });
});
