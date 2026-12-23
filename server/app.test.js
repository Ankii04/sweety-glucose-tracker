import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "./app.js";
import { db } from "./db.js";
import { range } from "./readings.js";
import { readingError } from "../glucose.js";

const day = "2024-03-01";
const entry = { day, slot: 0, value: 100 };
const emails = [];
async function account() {
  const agent = request.agent(app);
  const email = randomUUID() + "@example.test";
  const profile = { email, name: "Test", password: "test-pass-123" };
  await agent.post("/api/register").send(profile).expect(201);
  emails.push(email);
  await agent.post("/api/register").send(profile).expect(409);
  await agent
    .post("/api/login")
    .send({ ...profile, password: "incorrect" })
    .expect(401);
  await agent.post("/api/login").send(profile).expect(200);
  return agent;
}
after(async () => {
  await db.query("DELETE FROM users WHERE email=ANY($1::text[])", [emails]);
  await db.end();
});

test("calendar boundaries include leap day and year rollover", () => {
  assert.deepEqual(range(day, "previous"), ["2024-02-01", "2024-02-29"]);
  assert.deepEqual(range("2024-01-15", "previous"), [
    "2023-12-01",
    "2023-12-31",
  ]);
  assert.deepEqual(range("2024-01-15", "mtd"), ["2024-01-01", "2024-01-15"]);
});
test("integer limits and valid calendar dates", () => {
  for (const value of [40, 600])
    assert.equal(readingError({ ...entry, value }), undefined);
  for (const value of [undefined, null, "", 39, 601, 50.5, "100"])
    assert.ok(readingError({ ...entry, value }));
  for (const day of ["2023-02-29", "2999-12-01", "wrong"])
    assert.ok(readingError({ ...entry, day }));
});
test("concurrent saves, daily cap and edit collisions", async () => {
  const a = await account();
  const post = (data) => a.post("/api/readings").send({ ...entry, ...data });
  const results = await Promise.all([post({}), post({})]);
  assert.deepEqual(results.map((x) => x.status).sort(), [201, 409]);
  await post({ slot: 4 }).expect(400);
  await post({ value: 22 }).expect(400);
  const {
    body: { id },
  } = await post({ slot: 1 }).expect(201);
  await a
    .put("/api/readings/" + id)
    .send(entry)
    .expect(409);
  await post({ slot: 2 }).expect(201);
  await post({ slot: 3 }).expect(201);
  const conflict = await post({}).expect(409);
  assert.match(conflict.body.error, /4 readings/);
});
test("reports isolate owners, include both ends, refresh after edits and deletes", async () => {
  const a = await account(),
    b = await account();
  const report = (agent, period) =>
    agent.get("/api/reports").query({ day, period }).expect(200);
  const {
    body: { id },
  } = await a.post("/api/readings").send(entry).expect(201);
  const path = "/api/readings/" + id;
  await b.delete(path).expect(404);
  await b.put(path).send(entry).expect(404);
  assert.equal((await report(b, "daily")).body.count, 0);
  assert.deepEqual((await b.get("/api/readings")).body, []);
  await a
    .put(path)
    .send({ ...entry, value: 121 })
    .expect(200);
  assert.equal((await report(a, "daily")).body.average, 121);
  for (const [day, value] of [
    ["2024-02-01", 40],
    ["2024-02-29", 600],
    ["2024-02-10", 99],
    ["2024-03-02", 88],
  ])
    await a
      .post("/api/readings")
      .send({ ...entry, day, value })
      .expect(201);
  const { highest, lowest, count, average } = (await report(a, "previous"))
    .body;
  assert.deepEqual([highest, lowest, count, average], [600, 40, 3, 246.3]);
  assert.equal((await report(a, "mtd")).body.count, 1);
  assert.equal((await a.get("/api/readings?page=2&limit=1")).body[0].id, id);
  await a.delete(path).expect(204);
  assert.equal((await report(a, "daily")).body.average, null);
  await a.post("/api/logout").send({}).expect(204);
  await a.get("/api/readings").expect(401);
});
