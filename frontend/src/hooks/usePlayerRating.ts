import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAudioQueueActions } from "../contexts/audioQueueContext";
import { useToast } from "../contexts/ToastContext.tsx";
import { queryClient } from "../queryClient.ts";
import {
  libraryRatingQueryOptions,
  rateLibraryItem,
} from "../utils/api/endpoints/libraryRatings.ts";
import { getApiErrorText } from "../utils/api/errors.ts";

const LIKED_RATING = 5;
const DISLIKED_RATING = 1;
const LIKED_FROM = 4;
// Flow and shared playlist songs resolve to their library track on the server.
const RATEABLE_ID = /^(song|flow-song|shared-song):/;

export function usePlayerRating(target: { id: string; name: string } | null) {
  const toast = useToast();
  const { playNext } = useAudioQueueActions();
  const [pending, setPending] = useState(false);
  const id = target && RATEABLE_ID.test(target.id) ? target.id : null;
  const options = libraryRatingQueryOptions(id ?? "none");
  const { data } = useQuery({ ...options, enabled: id !== null });
  if (id === null || !target) return null;
  const label = target.name || "this track";
  const current = data?.rating ?? 0;
  const liked = current >= LIKED_FROM;

  const save = async (rating: number) => {
    await rateLibraryItem(id, rating);
    queryClient.setQueryData(options.queryKey, { id, rating });
  };

  const rate = async (rating: number, verb: "like" | "dislike" | "unlike") => {
    if (pending) return;
    setPending(true);
    try {
      await save(rating);
      if (verb === "dislike") playNext();
      const message = { like: "Liked", dislike: "Disliked", unlike: "Removed like from" }[verb];
      toast.addToast(
        {
          message: `${message} ${label}`,
          action: {
            label: "Undo",
            onClick: async () => {
              try {
                await save(current);
              } catch (error) {
                toast.showError(
                  `Could not undo that for ${label}. ${getApiErrorText(error, "message") || "Try again."}`,
                );
              }
            },
          },
          duration: 8000,
        },
        "success",
      );
    } catch (error) {
      toast.showError(
        `Could not ${verb} ${label}. Nothing changed. ${getApiErrorText(error, "message") || "Try again."}`,
      );
    } finally {
      setPending(false);
    }
  };

  return {
    pending,
    liked,
    // rate() reports its own failures in a toast.
    like: () => {
      (liked ? rate(0, "unlike") : rate(LIKED_RATING, "like")).catch(() => {});
    },
    dislike: () => {
      rate(DISLIKED_RATING, "dislike").catch(() => {});
    },
  };
}
