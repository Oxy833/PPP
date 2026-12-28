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
  const prompt = fs.readFileSync(
    path.join(__dirname, "IMPLEMENTATION_PLAN.md"),
    "utf8",
  );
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
