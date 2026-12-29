import { db } from "../config/db-sqlite.ts";
import { playedSongKey } from "./playedSongKey.ts";

// Ratings come from the player's thumbs and from Subsonic clients alike, so both read the same rule.
export const DISLIKED_RATING = 2;
export const LIKED_RATING = 4;
// A net score at or below this stops an artist seeding Discover. An artist rating counts double.
const DISLIKED_ARTIST_SCORE = -2;

const dislikedSongKeysStmt = db.prepare<[number, number], { key: string }>(`
  SELECT entity_key AS key FROM subsonic_ratings
  WHERE user_id = ? AND entity_kind = 'song' AND rating <= ?
`);

const dislikedTrackIdsStmt = db.prepare<[number, number], { id: number }>(`
  SELECT track.id FROM subsonic_ratings AS rating
  JOIN library_tracks AS track ON track.identity_key = rating.entity_key
  WHERE rating.user_id = ? AND rating.entity_kind = 'song' AND rating.rating <= ?
`);

const dislikedArtistsStmt = db.prepare<
  [{ userId: number; disliked: number; liked: number; threshold: number }],
  { mbid: string | null; artistName: string }
>(`
  WITH rated AS (
    SELECT rating.rating, rating.entity_kind AS kind, CASE rating.entity_kind
      WHEN 'artist' THEN (SELECT id FROM library_artists WHERE identity_key = rating.entity_key)
      WHEN 'album' THEN (SELECT artist_id FROM library_albums WHERE identity_key = rating.entity_key)
      ELSE (
        SELECT album.artist_id FROM library_tracks AS track
        JOIN library_album_tracks AS link ON link.track_id = track.id
        JOIN library_albums AS album ON album.id = link.album_id
        WHERE track.identity_key = rating.entity_key
        ORDER BY album.id LIMIT 1
      )
    END AS artist_id
    FROM subsonic_ratings AS rating
    WHERE rating.user_id = @userId AND (rating.rating <= @disliked OR rating.rating >= @liked)
  )
  SELECT artist.mbid, artist.name AS artistName
  FROM rated JOIN library_artists AS artist ON artist.id = rated.artist_id
  GROUP BY artist.id
  HAVING SUM(
    (CASE WHEN rated.rating <= @disliked THEN -1 ELSE 1 END) *
    (CASE WHEN rated.kind = 'artist' THEN 2 ELSE 1 END)
  ) <= @threshold
`);

export function dislikedSongKeys(userId: number | null) {
  if (userId == null) return new Set<string>();
  return new Set(dislikedSongKeysStmt.all(userId, DISLIKED_RATING).map((row) => row.key));
}

export function dislikedTrackIds(userId: number) {
  return new Set(dislikedTrackIdsStmt.all(userId, DISLIKED_RATING).map((row) => row.id));
}

const songRatingStmt = db.prepare<[number, string], { rating: number }>(`
  SELECT rating FROM subsonic_ratings WHERE user_id = ? AND entity_kind = 'song' AND entity_key = ?
`);

export function isDislikedPlay(userId: number, trackId: string) {
  const key = playedSongKey(trackId);
  const rating = key ? songRatingStmt.get(userId, key)?.rating : undefined;
  return rating != null && rating <= DISLIKED_RATING;
}

export function dislikedArtists(userId: number) {
  return dislikedArtistsStmt.all({
    userId,
    disliked: DISLIKED_RATING,
    liked: LIKED_RATING,
    threshold: DISLIKED_ARTIST_SCORE,
  });
}
