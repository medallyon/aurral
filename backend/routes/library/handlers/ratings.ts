import { Hono } from "hono";
import * as v from "valibot";
import { noCache } from "../../../middleware/cacheHeaders.ts";
import { requireAuth, requireUserAccount } from "../../../middleware/guards.ts";
import type { AppEnv } from "../../../middleware/requestUser.ts";
import { validate } from "../../../middleware/validate.ts";
import { getRating, setRating } from "../../../services/subsonicLibraryService.ts";

const ratingTarget = v.pipe(v.string(), v.regex(/^(artist|album|song|flow-song|shared-song):.+/));

const ratingInput = v.object({
  id: ratingTarget,
  rating: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(5)),
});

export default new Hono<AppEnv>()
  .basePath("/library")
  .get(
    "/ratings",
    requireAuth,
    requireUserAccount,
    noCache,
    validate("query", v.object({ id: ratingTarget })),
    (c) => {
      const { id } = c.req.valid("query");
      return c.json({ id, rating: getRating(c.var.user, id) }, 200);
    },
  )
  .post(
    "/ratings",
    requireAuth,
    requireUserAccount,
    noCache,
    validate("json", ratingInput),
    async (c) => {
      const { id, rating } = c.req.valid("json");
      if (!(await setRating(c.var.user, id, rating)))
        return c.json({ error: "Invalid rating target" }, 400);
      return c.json({ id, rating }, 200);
    },
  );
