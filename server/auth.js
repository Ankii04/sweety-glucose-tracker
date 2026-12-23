import bcrypt from "bcrypt";
import { randomBytes, createHash } from "node:crypto";
import { Router } from "express";
import { db } from "./db.js";

export const auth = Router();
const digest = (token) => createHash("sha256").update(token).digest("hex");
const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.SECURE_COOKIE === "true",
};
const clean = (s) => (typeof s === "string" ? s.trim() : "");
auth.post("/register", async (req, res) => {
  const { name, email, password } = req.body ?? {};
  const address = clean(email).toLowerCase();
  if (!clean(name) || clean(name).length > 80)
    return res.status(400).json({ error: "Enter a name up to 80 characters." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254)
    return res.status(400).json({ error: "Enter a valid email." });
  if (
    typeof password !== "string" ||
    password.trim().length < 8 ||
    Buffer.byteLength(password) > 72
  )
    return res
      .status(400)
      .json({
        error:
          "Use at least 8 characters and at most 72 bytes for your password.",
      });
  const hash = await bcrypt.hash(password, 12);
  const result = await db.query(
    "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
    [clean(name), address, hash],
  );
  if (!result.rowCount)
    return res
      .status(409)
      .json({ error: "This email is already registered. Sign in instead." });
  res.sendStatus(201);
});

auth.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  const {
    rows: [user],
  } = await db.query("SELECT * FROM users WHERE email=$1", [
    clean(email).toLowerCase(),
  ]);
  if (
    !user ||
    typeof password !== "string" ||
    Buffer.byteLength(password) > 72 ||
    !(await bcrypt.compare(password, user.password_hash))
  )
    return res.status(401).json({ error: "Incorrect email or password." });
  const token = randomBytes(32).toString("hex");
  await db.query("DELETE FROM sessions WHERE expires_at<=now()");
  await db.query("INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')", [
    digest(token),
    user.id,
  ]);
  res
    .cookie("session", token, { ...cookie, maxAge: 7 * 86400000 })
    .json({ name: user.name });
});

auth.post("/logout", async (req, res) => {
  await db.query("DELETE FROM sessions WHERE token_hash=$1", [
    digest(String(req.cookies.session)),
  ]);
  res.clearCookie("session", cookie).sendStatus(204);
});

auth.use(async (req, res, next) => {
  const {
    rows: [user],
  } = await db.query(
    "SELECT id,name FROM users JOIN sessions ON users.id=user_id WHERE token_hash=$1 AND expires_at>now()",
    [digest(String(req.cookies.session))],
  );
  if (!user) return res.status(401).json({ error: "Please sign in again." });
  req.user = user;
  next();
});
auth.get("/me", (req, res) => res.json({ name: req.user.name }));
