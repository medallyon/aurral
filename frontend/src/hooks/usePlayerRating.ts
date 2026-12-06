import { useState } from "react";
import { useAudioQueue } from "../contexts/audioQueueContext";
import { useToast } from "../contexts/ToastContext.tsx";
import { rateLibraryItem } from "../utils/api/endpoints/library.ts";
import { getApiErrorText } from "../utils/api/errors.ts";

const LIKED_RATING = 5;
const DISLIKED_RATING = 1;

export function usePlayerRating(target: { id: string; name: string } | null) {
  const toast = useToast();
  const { playNext } = useAudioQueue();
  const [pending, setPending] = useState(false);
  if (!target?.id.startsWith("song:")) return null;
  const { id } = target;
  const label = target.name || "this track";

  const rate = async (rating: number, verb: "like" | "dislike") => {
    if (pending) return;
    setPending(true);
    try {
      await rateLibraryItem(id, rating);
      if (verb === "dislike") playNext();
      toast.addToast(
        {
          message: `${verb === "like" ? "Liked" : "Disliked"} ${label}`,
          action: {
            label: "Undo",
            onClick: async () => {
              try {
                await rateLibraryItem(id, 0);
              } catch (error) {
                toast.showError(
                  `Could not undo the ${verb} for ${label}. ${getApiErrorText(error, "message") || "Try again."}`,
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
    like: () => rate(LIKED_RATING, "like"),
    dislike: () => rate(DISLIKED_RATING, "dislike"),
  };
}
