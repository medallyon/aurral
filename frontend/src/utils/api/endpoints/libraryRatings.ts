import { queryOptions } from "@tanstack/react-query";
import { parseResponse } from "hono/client";
import { libraryRatingsClient } from "../clients/libraryRatings.ts";

export const libraryRatingQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ["library", "rating", id],
    queryFn: ({ signal }) =>
      parseResponse(libraryRatingsClient.ratings.$get({ query: { id } }, { init: { signal } })),
    staleTime: 30_000,
  });

export const rateLibraryItem = (id: string, rating: number) =>
  parseResponse(libraryRatingsClient.ratings.$post({ json: { id, rating } }));
