import { hc } from "hono/client";
import type libraryRatings from "../../../../../backend/routes/library/handlers/ratings.ts";
import { API_BASE_URL, apiFetch } from "../core.ts";

export const libraryRatingsClient = hc<typeof libraryRatings>(API_BASE_URL, {
  fetch: apiFetch,
}).library;
