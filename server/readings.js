import { Router } from "express";
import { db } from "./db.js";
import { readingError, dateError, slots } from "../glucose.js";

export const readings = Router();
const fields = "id, day::text AS day, slot, value";
const missing = (res) => res.status(404).json({ error: "Reading not found." });
readings.param("id", (req, res, next, id) => {
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647)
    return missing(res);
  next();
});
readings.get("/readings", async (req, res) => {
  const { page = "1", limit = "20" } = req.query;
  if (
    ![page, limit].every(
      (x) => typeof x === "string" && /^[1-9]\d{0,5}$/.test(x),
    ) ||
    limit > 100
  )
    return res
      .status(400)
      .json({
        error:
          "Use positive page and limit numbers, up to 100 readings per page.",
      });
  const { rows } = await db.query(
    "SELECT " +
      fields +
      " FROM readings WHERE user_id=$1 ORDER BY day DESC,slot LIMIT $2 OFFSET $3",
    [req.user.id, limit, (page - 1) * limit],
  );
  res.json(rows);
});
async function save(req, res) {
  const { day, slot, value } = req.body ?? {};
  const error = readingError({ day, slot, value });
  if (error) return res.status(400).json({ error });
  const id = req.params.id;
  const args = [req.user.id, day, slot, value];
  try {
    const result = id
      ? await db.query(
          "UPDATE readings SET day=$2,slot=$3,value=$4 WHERE user_id=$1 AND id=$5 RETURNING " +
            fields,
          [...args, id],
        )
      : await db.query(
          "INSERT INTO readings(user_id,day,slot,value) VALUES($1,$2,$3,$4) RETURNING " +
            fields,
          args,
        );
    if (!result.rowCount) return missing(res);
    res.status(id ? 200 : 201).json(result.rows[0]);
  } catch (err) {
    if (err.code !== "23505") throw err;
    const { rowCount } = await db.query(
      "SELECT id FROM readings WHERE user_id=$1 AND day=$2 AND id<>$3",
      [req.user.id, day, id || 0],
    );
    res
      .status(409)
      .json({
        error:
          rowCount === 4
            ? "You can add only 4 readings per day."
            : slots[slot] + " is already recorded for this date.",
      });
  }
}
readings.post("/readings", save);
readings.put("/readings/:id", save);
readings.delete("/readings/:id", async (req, res) => {
  const result = await db.query(
    "DELETE FROM readings WHERE user_id=$1 AND id=$2",
    [req.user.id, req.params.id],
  );
  if (!result.rowCount) return missing(res);
  res.sendStatus(204);
});

export function range(day, period) {
  const first = day.slice(0, 8) + "01";
  if (period === "daily") return [day, day];
  if (period === "mtd") return [first, day];
  if (period === "previous") {
    const last = new Date(Date.parse(first) - 86400000)
      .toISOString()
      .slice(0, 10);
    return [last.slice(0, 8) + "01", last];
  }
}
readings.get("/reports", async (req, res) => {
  const { day, period } = req.query;
  const error = dateError(day);
  if (error) return res.status(400).json({ error });
  const dates = range(day, period);
  if (!dates) return res.status(400).json({ error: "Choose a report period." });
  // At most 124 records. Compute all statistics from the same snapshot.
  const { rows } = await db.query(
    "SELECT " +
      fields +
      " FROM readings WHERE user_id=$1 AND day BETWEEN $2 AND $3 ORDER BY day,slot",
    [req.user.id, ...dates],
  );
  const values = rows.map((r) => r.value);
  const count = values.length;
  res.json({
    dates,
    rows,
    count,
    highest: count ? Math.max(...values) : null,
    lowest: count ? Math.min(...values) : null,
    average: count
      ? Math.round((values.reduce((a, b) => a + b, 0) * 10) / count) / 10
      : null,
  });
});
