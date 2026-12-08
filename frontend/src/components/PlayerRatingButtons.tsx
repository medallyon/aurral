import { ThumbsDown, ThumbsUp } from "./icons";
import { usePlayerRating } from "../hooks/usePlayerRating.ts";
import TooltipButton from "./TooltipButton";

const VARIANTS = {
  bar: {
    className: "btn btn-secondary btn-sm btn-icon global-player__control",
    icon: "artist-icon-sm",
  },
  fullscreen: {
    className: "btn btn-ghost btn-icon fullscreen-player__favorite fullscreen-player__chrome",
    icon: undefined,
  },
  panel: { className: "btn btn-ghost btn-icon btn-xs", icon: "artist-icon-sm" },
  sheet: { className: "now-playing__icon-button", icon: undefined },
};

type Props = {
  target: { id: string; name: string } | null;
  variant: keyof typeof VARIANTS;
};

export function PlayerRatingButtons({ target, variant }: Props) {
  const rating = usePlayerRating(target);
  if (!rating) return null;
  const { className, icon } = VARIANTS[variant];
  const fill = rating.liked ? "currentColor" : "none";
  const likeLabel = rating.liked ? "Remove like" : "Like";
  const likeClass = `${className}${variant === "fullscreen" && rating.liked ? " is-active" : ""}`;

  if (variant === "sheet") {
    return (
      <>
        <button
          type="button"
          className={likeClass}
          onClick={() => void rating.like()}
          disabled={rating.pending}
          aria-pressed={rating.liked}
          aria-label={likeLabel}
        >
          <ThumbsUp aria-hidden="true" fill={fill} />
        </button>
        <button
          type="button"
          className={className}
          onClick={() => void rating.dislike()}
          disabled={rating.pending}
          aria-label="Dislike and skip"
        >
          <ThumbsDown aria-hidden="true" />
        </button>
      </>
    );
  }

  return (
    <>
      <TooltipButton
        tooltipPlacement="top"
        label={likeLabel}
        className={likeClass}
        onClick={() => void rating.like()}
        disabled={rating.pending}
        aria-pressed={rating.liked}
      >
        <ThumbsUp aria-hidden="true" className={icon} fill={fill} />
      </TooltipButton>
      <TooltipButton
        tooltipPlacement="top"
        label="Dislike and skip"
        className={className}
        onClick={() => void rating.dislike()}
        disabled={rating.pending}
      >
        <ThumbsDown aria-hidden="true" className={icon} />
      </TooltipButton>
    </>
  );
}
