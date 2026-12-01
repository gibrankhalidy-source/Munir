import { Hono } from "hono";
import { getDb } from "../db.ts";
import { requireAdmin, type AppEnv } from "../auth.ts";

export const searchRoutes = new Hono<AppEnv>();

searchRoutes.use("*", requireAdmin);

searchRoutes.get("/", (c) => {
  const db = getDb();
  const query = (c.req.query("q") ?? "").trim();

  if (query.length < 2) {
    return c.json({ query, submissions: [], essays: [], total: 0 });
  }

  const like = `%${query}%`;

  const submissions = db.all(
    `SELECT s.id, s.code, s.submitted_at AS submittedAt, cl.category, cl.score, a.grp AS "group",
            e.id AS essayId
     FROM submissions s
     LEFT JOIN classifications cl ON cl.submission_id = s.id
     LEFT JOIN assignments a ON a.submission_id = s.id
     LEFT JOIN essays e ON e.submission_id = s.id
     WHERE s.code LIKE ? OR cl.category LIKE ? OR a.grp LIKE ?
     ORDER BY s.submitted_at DESC
     LIMIT 6`,
    [like, like, like],
  );

  const essays = db.all(
    `SELECT e.id, e.title, e.updated_at AS updatedAt, s.code, s.id AS submissionId
     FROM essays e
     JOIN submissions s ON s.id = e.submission_id
     WHERE e.title LIKE ? OR s.code LIKE ? OR e.content LIKE ?
     ORDER BY e.updated_at DESC
     LIMIT 6`,
    [like, like, like],
  );

  return c.json({
    query,
    submissions,
    essays,
    total: submissions.length + essays.length,
  });
});
