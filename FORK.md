# medallyon/aurral

Fork of [lklynet/aurral](https://github.com/lklynet/aurral) with track likes and dislikes: 👍/👎 in the player, and 1 to 2 star songs left out of radio and mixes, counted against Discover seeds, and kept out of your taste profile when you play them anyway. Unlike upstream's "Exclude from taste profile", which only stops plays shaping recommendations, a dislike also skips the song. Both apply to future plays only.

## Branches

- `main`: upstream `main` plus the fork's changes. Deployed.
- Feature branches start from `main` and merge back into it.

## Automation

- **Fork sync** (`.github/workflows/fork-sync.yml`, Mondays 03:17 UTC, or run it by hand) merges upstream `main`, runs `vp run check` and the fork's tests, then pushes. On a conflict or a failure it pushes nothing and the run fails: merge by hand, `git fetch upstream && git merge upstream/main`.
- **Fork image** (`.github/workflows/fork-image.yml`) builds `ghcr.io/medallyon/aurral:latest` on every push to `main`.
- Upstream's own workflows are turned off in this fork's Actions settings, not edited, so their files merge cleanly.
- Secret `FORK_SYNC_DEPLOY_KEY`: private half of a write deploy key. `GITHUB_TOKEN` may not push upstream's workflow changes.

## Keeping merges clean

The fork's code lives in its own files. Upstream files get only an import and a few lines each:

| Own file                                                                                   | Seam in upstream code                                                                                            |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `backend/services/trackRatings.ts`                                                         | `radio.ts`, `discovery/mixes.ts`, `discovery/favoriteArtists.ts`, `discovery/provider.ts`, `playEventService.ts` |
| `backend/routes/library/handlers/ratings.ts`                                               | `routes/library/index.ts`                                                                                        |
| `frontend/src/components/PlayerRatingButtons.tsx`                                          | `GlobalPlayerBar.tsx`, `FullscreenPlayer.tsx`, `PlayerNowPlaying.tsx`                                            |
| `frontend/src/hooks/usePlayerRating.ts`, `utils/api/{clients,endpoints}/libraryRatings.ts` | none                                                                                                             |
| `getRating`                                                                                | `services/subsonicLibraryService.ts`                                                                             |
| `frontend/src/utils/loungeControls.ts` (listeners pause, resume and skip)                  | `loungeService.ts`, `routes/lounge.ts`, `LoungeContext.tsx`, `lib/lounge.ts`                                     |

Aurral plugins can't do this: they get menu actions and events, but no player buttons and no say in radio, mixes or Discover.
