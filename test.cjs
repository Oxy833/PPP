const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const open = require("./bank.cjs"),
  validate = require("./validate.cjs");
const starter = require("./starter.json"),
  [q, mcq] = starter.questions;
const pack = (...questions) => ({ schemaVersion: 1, questions });
const attempt = {
  uid: "a",
  id: q.id,
  revision: q.revision,
  session: "session",
  date: new Date().toISOString(),
  score: 1,
  note: "private",
  choice: null,
  errors: ["Arithmetic"],
};
test("starter pack and past paper requirements", () => {
  assert.equal(validate(starter).length, 10);
  assert.throws(() => validate(pack({ ...q, origin: "past_paper" })), /source/);
  const source = {
    year: "2020",
    session: "June",
    paper: "1",
    question: "2a",
    markSchemeRef: "p2",
  };
  assert.equal(
    validate(pack({ ...q, origin: "past_paper", source }))[0].source.year,
    "2020",
  );
});
test("bad marks, options, repeated IDs and missing images fail", () => {
  for (const item of [
    { ...q, marks: 1 },
    { ...mcq, options: ["a"] },
    { ...mcq, correctOption: "E" },
    { ...q, media: [{ path: "media/a.png", alt: "Figure" }] },
    { ...q, media: [{ path: "../a.png", alt: "Figure" }] },
  ])
    assert.throws(() => validate(pack(item)));
  assert.throws(() => validate(pack(q, q)), /Repeated/);
});
test("reimport, conflicts and rollback", (t) => {
  const b = open(":memory:");
  t.after(() => b.close());
  assert.equal(b.run("import", { pack: starter }).questions.length, 10);
  const extra = { ...q, id: "extra" };
  assert.equal(b.run("preview", { pack: pack(extra) })[0].duplicate, true);
  assert.throws(
    () => b.run("import", { pack: pack(extra, { ...q, stem: "Changed" }) }),
    /conflicting/,
  );
  assert.equal(b.run("read").questions.length, 10);
});
test("persist revisions and validate scores on restart", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bank-")),
    file = path.join(dir, "test.sqlite");
  let b = open(file);
  for (const score of [-1, 1.5, 3])
    assert.throws(() => b.run("save", { ...attempt, score }));
  b.run("save", attempt);
  assert.throws(() => b.run("save", attempt));
  b.run("import", {
    pack: pack({ ...q, revision: q.revision + 1, answer: "Updated" }),
  });
  b.close();
  b = open(file);
  t.after(() => {
    b.close();
    fs.rmSync(dir, { recursive: true });
  });
  const state = b.run("read");
  assert.equal(state.questions.length, 11);
  assert.deepEqual(state.attempts, [attempt]);
});
test("restore preserves media and rolls back invalid attempts", (t) => {
  const b = open(":memory:");
  t.after(() => b.close());
  const image =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  b.run("import", {
    pack: pack({
      ...q,
      id: "media",
      media: [{ path: "media/a.png", alt: "Figure" }],
    }),
    files: { "media/a.png": image },
  });
  const state = b.run("save", attempt);
  const backup = { format: "papertrail-1", ...state };
  b.run("save", { ...attempt, uid: "b" });
  assert.throws(() =>
    b.run("restore", { ...backup, attempts: [{ ...attempt, score: 100 }] }),
  );
  assert.equal(b.run("read").attempts.length, 2);
  assert.deepEqual(b.run("restore", backup), state);
});
test("bank membership, enabled states and legacy restores", (t) => {
  const b = open(":memory:");
  t.after(() => b.close());
  const extra = { ...q, id: "sample" };
  const data = {
    filename: "physics.json",
    pack: { ...pack(extra), name: "Mechanics", description: "Practice" },
  };
  b.run("import", data);
  const state = b.run("import", data);
  assert.equal(state.packs.length, 2);
  const p = state.packs[1];
  assert.equal(p.name, "Mechanics");
  const off = b.run("toggle", { key: p.key, enabled: false });
  assert.equal(off.packs[1].enabled, false);
  assert.deepEqual(b.run("restore", { ...off, format: "papertrail-1" }), off);
  const restored = b.run("restore", {
    format: "papertrail-1",
    questions: [
      { ...q, images: [], revision: 1 },
      { ...extra, images: [] },
    ],
    attempts: [{ ...attempt, revision: 1 }],
  });
  assert.equal(restored.packs.length, 2);
  assert.equal(restored.attempts[0].revision, 1);
  assert.equal(
    restored.questions.filter((q) => q.subject !== "Further Maths").length,
    3,
  );
  assert.equal(
    restored.questions.filter((q) => q.subject === "Further Maths").length,
    2,
  );
});
test("the generation prompt contains a valid pack with definitions", () => {
  const prompt = fs
    .readFileSync(path.join(__dirname, "IMPLEMENTATION_PLAN.md"), "utf8")
    .replace(/\r\n/g, "\n");
  const sample = JSON.parse(
    prompt.slice(
      prompt.indexOf('{\n  "schemaVersion"'),
      prompt.indexOf("\nRules:"),
    ),
  );
  assert.ok(validate(sample)[0].glossary["inner derivative"]);
});
test("upgrading an earlier starter bank adds Further Maths without enabling a disabled bank", (t) => {
  const db = open(":memory:");
  t.after(() => db.close());
  const { questions, packs } = db.run("read");
  const original = questions.slice(0, 8);
  const state = db.run("restore", {
    format: "papertrail-1",
    questions: original,
    attempts: [attempt],
    packs: [{ ...packs[0], enabled: false, refs: packs[0].refs.slice(0, 8) }],
  });
  assert.equal(state.packs[0].enabled, false);
  assert.equal(state.packs[0].refs.length, 10);
  assert.equal(
    state.questions.filter((q) => q.subject === "Further Maths").length,
    2,
  );
  assert.deepEqual(state.attempts, [attempt]);
});
test("local rolling dates include today and custom bounds", async () => {
  const { dateRange } = await import("./stats.ts");
  const now = new Date(2024, 2, 31, 18);
  assert.deepEqual(dateRange("Today", "", "", now), [
    "2024-03-31",
    "2024-03-31",
  ]);
  assert.deepEqual(dateRange("Last week", "", "", now), [
    "2024-03-25",
    "2024-03-31",
  ]);
  assert.deepEqual(dateRange("Last month", "", "", now), [
    "2024-03-01",
    "2024-03-31",
  ]);
  assert.deepEqual(dateRange("Last year", "", "", now), [
    "2023-04-01",
    "2024-03-31",
  ]);
  assert.deepEqual(dateRange("Lifetime", "", "", now), ["", ""]);
  assert.deepEqual(dateRange("Custom", "2024-01-01", "2024-02-29", now), [
    "2024-01-01",
    "2024-02-29",
  ]);
});
test("daily chart weights by marks and fits percentages to elapsed days", async () => {
  const { dailyScores, fit } = await import("./stats.ts");
  const sample = (day, subject, score, available) => ({
    date: new Date(2026, 0, day, 12).toISOString(),
    subject,
    score,
    available,
  });
  const days = dailyScores([
    sample(9, "A", 5, 5),
    sample(1, "A", 1, 2),
    sample(1, "A", 0, 1),
    sample(1, "B", 0, 1),
  ]);
  assert.deepEqual(days[0].subjects.get("A"), { earned: 1, possible: 3 });
  assert.equal(days[0].value, 25);
  assert.equal(fit(days)(days[0].time + 4), 62.5);
  assert.equal(fit(days.slice(0, 1)), null);
});
test("compact tutor report shares a stem across retries and keeps notes opt-in", async () => {
  const { tutorReport } = await import("./stats.ts");
  const a = {
    ...attempt,
    subject: "Physics",
    stem: "Work out the speed.",
    available: 2,
    questionKey: "a@1",
    correct: null,
    options: [],
  };
  const rows = [a, { ...a, score: 2, errors: [] }];
  assert.deepEqual(tutorReport(rows, false), [
    {
      subject: a.subject,
      question: a.stem,
      marks: 2,
      answers: [{ score: 1, errors: ["Arithmetic"] }, { score: 2 }],
    },
  ]);
  assert.equal(tutorReport(rows, true)[0].answers[0].note, a.note);
});
test("math renderer and bundled stylesheet use the same KaTeX", () => {
  const renderer = require("node:module").createRequire(
    require.resolve("rehype-katex"),
  );
  assert.equal(renderer.resolve("katex"), require.resolve("katex"));
});
test("attempt deletion is selective and rolls back stale selections", (t) => {
  const b = open(":memory:");
  t.after(() => b.close());
  b.run("save", attempt);
  b.run("save", { ...attempt, uid: "b" });
  assert.throws(() => b.run("deleteAttempts", ["a", "missing"]));
  const state = b.run("deleteAttempts", ["b"]);
  assert.deepEqual(state.attempts, [attempt]);
  assert.equal(state.questions.length, starter.questions.length);
});
