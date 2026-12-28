import assert from "node:assert/strict";
import { beforeEach, test } from "vite-plus/test";
import { resetDatabase, setupIsolatedBackend } from "../helpers/backendTestHarness.ts";

const [, { db }, store, { dislikedArtists }, { getTopFavoriteArtists }, playEvents] =
  await setupIsolatedBackend(
    "discovery-track-ratings",
    () => import("../../backend/config/db-sqlite.ts"),
    () => import("../../backend/services/libraryMediaStore.ts"),
    () => import("../../backend/services/trackRatings.ts"),
    () => import("../../backend/services/discovery/favoriteArtists.ts"),
    () => import("../../backend/services/playEventService.ts"),
  );

function addArtist(name: string, trackCount: number) {
  const artist = store.upsertLibraryArtist({ identityKey: `artist:${name}`, mbid: null, name });
  const album = store.upsertLibraryAlbum({
    identityKey: `album:${name}`,
    artistId: artist.id,
    title: `${name} LP`,
  });
  for (let index = 0; index < trackCount; index += 1) {
    const track = store.upsertLibraryTrack({
      identityKey: `track:${name}:${index}`,
      title: `${name} ${index}`,
      artistName: name,
    });
    store.linkLibraryAlbumTrack({ albumId: album.id, trackId: track.id, trackNumber: index + 1 });
  }
}

let userId = 0;
const rate = (kind: string, key: string, rating: number) =>
  db
    .prepare(
      `INSERT INTO subsonic_ratings (user_id, entity_kind, entity_key, rating, updated_at)
       VALUES (?, ?, ?, ?, 0)`,
    )
    .run(userId, kind, key, rating);
const names = (artists: { artistName: string }[]) =>
  artists.map((artist) => artist.artistName).toSorted();

beforeEach(() => {
  resetDatabase(db);
  userId = db
    .prepare<[], { id: number }>(
      "INSERT INTO users (username, password_hash) VALUES ('listener', 'x') RETURNING id",
    )
    .get()!.id;
  for (const name of ["Boards", "Caribou", "Daft", "Enya", "Fela"]) addArtist(name, 3);
});

test("four and five star ratings seed Discover like favorites, other ratings don't", () => {
  rate("song", "track:Boards:0", 5);
  rate("album", "album:Caribou", 4);
  rate("artist", "artist:Daft", 3);
  rate("song", "track:Enya:0", 1);

  assert.deepEqual(names(getTopFavoriteArtists(userId, 10)), ["Boards", "Caribou"]);
});

test("an artist stops seeding Discover once dislikes outweigh likes by two", () => {
  rate("song", "track:Boards:0", 1);
  rate("song", "track:Boards:1", 2);
  rate("song", "track:Caribou:0", 1);
  rate("song", "track:Daft:0", 1);
  rate("song", "track:Daft:1", 1);
  rate("song", "track:Daft:2", 5);
  rate("artist", "artist:Enya", 2);
  rate("artist", "artist:Fela", 1);
  rate("song", "track:Fela:0", 5);
  rate("song", "track:Fela:1", 5);

  assert.deepEqual(names(dislikedArtists(userId)), ["Boards", "Enya"]);
});

test("a disliked song's plays stay in history but leave the taste profile", () => {
  const play = (index: number) =>
    playEvents.recordPlayEvent(userId, {
      trackId: `song:${encodeURIComponent(`track:Boards:${index}`)}`,
      title: `Boards ${index}`,
      artist: "Boards",
    });
  rate("song", "track:Boards:0", 1);
  rate("song", "track:Boards:1", 4);
  play(0);
  play(1);
  play(2);
  assert.equal(playEvents.getTopPlayedArtists(userId)[0]?.playcount, 2);

  db.prepare("DELETE FROM subsonic_ratings").run();
  play(0);
  assert.equal(playEvents.getTopPlayedArtists(userId)[0]?.playcount, 3);
  assert.equal(playEvents.getPlayHistory(userId).length, 4);
});
