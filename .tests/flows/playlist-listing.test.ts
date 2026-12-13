import { test, beforeEach, afterAll } from "vite-plus/test";
import assert from "node:assert/strict";
import { testUser } from "../helpers/userFixtures.ts";
import {
  setupIsolatedBackend,
  cleanupIsolatedState,
  resetDatabase,
} from "../helpers/backendTestHarness.ts";

const [
  isolatedState,
  { db },
  { dbOps },
  { flowPlaylistConfig, invalidateFlowPlaylistConfigCache },
] = await setupIsolatedBackend(
  "playlist-listing",
  () => import("../../backend/config/db-sqlite.ts"),
  () => import("../../backend/db/helpers/index.ts"),
  () => import("../../backend/services/playlists/flowPlaylistConfig.ts"),
);

const ADMIN = testUser(1, { role: "admin" });
const MEMBER = testUser(2);
const OTHER = testUser(3);

beforeEach(() => {
  resetDatabase(db);
  dbOps.updateSettings({
    integrations: {},
    onboardingComplete: true,
    flows: [],
    staticPlaylists: [],
  });
  invalidateFlowPlaylistConfigCache();
});

afterAll(async () => {
  await cleanupIsolatedState(isolatedState);
});

test("admin listing omits other users' playlists but admin can still open them", () => {
  const mine = flowPlaylistConfig.createStaticPlaylist({ name: "Mine", ownerUserId: 1 });
  const shared = flowPlaylistConfig.createStaticPlaylist({ name: "Shared", ownerUserId: 2 });
  flowPlaylistConfig.updateStaticPlaylist(shared.id, { memberUserIds: [1] });
  const theirs = flowPlaylistConfig.createStaticPlaylist({ name: "Theirs", ownerUserId: 2 });

  const listed = flowPlaylistConfig.getStaticPlaylistsListedForUser(ADMIN).map(({ id }) => id);
  assert.deepEqual(listed.sort(), [mine.id, shared.id].sort());
  assert.equal(flowPlaylistConfig.getStaticPlaylistForUser(ADMIN, theirs.id)?.id, theirs.id);
});

test("regular users list only owned and shared playlists", () => {
  const owned = flowPlaylistConfig.createStaticPlaylist({ name: "Owned", ownerUserId: 2 });
  flowPlaylistConfig.createStaticPlaylist({ name: "Other", ownerUserId: 3 });

  assert.deepEqual(
    flowPlaylistConfig.getStaticPlaylistsListedForUser(MEMBER).map(({ id }) => id),
    [owned.id],
  );
  assert.deepEqual(flowPlaylistConfig.getStaticPlaylistsListedForUser(OTHER).length, 1);
});
