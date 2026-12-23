import { readings } from "./readings.js";
import express from "express";
import cookies from "cookie-parser";
import { auth } from "./auth.js";

export const app = express();
app.use(express.static("dist"));
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      !req.is("application/json") &&
      req.method !== "DELETE"
    )
      return res.status(415).json({ error: "Send JSON." });
    next();
  },
  express.json({ limit: "10kb" }),
  cookies(),
  auth,
  readings,
);
app.use((err, req, res, next) => {
  if (err.status === 400)
    return res.status(400).json({ error: "Invalid JSON." });
  console.error(err.code || err.message);
  res
    .status(500)
    .json({ error: "Unable to complete your request. Please try again." });
});
