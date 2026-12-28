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
  revision: 1,
  session: "session",
  date: new Date().toISOString(),
  score: 1,
  note: "private",
  choice: null,
  errors: ["Arithmetic"],
};
test("starter pack and past paper requirements", () => {
  assert.equal(validate(starter).length, 8);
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
  assert.equal(b.run("import", { pack: starter }).questions.length, 8);
  const extra = { ...q, id: "extra" };
  assert.equal(b.run("preview", { pack: pack(extra) })[0].duplicate, true);
  assert.throws(
    () => b.run("import", { pack: pack(extra, { ...q, stem: "Changed" }) }),
    /conflicting/,
  );
  assert.equal(b.run("read").questions.length, 8);
});
test("persist revisions and validate scores on restart", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bank-")),
    file = path.join(dir, "test.sqlite");
  let b = open(file);
  for (const score of [-1, 1.5, 3])
    assert.throws(() => b.run("save", { ...attempt, score }));
  b.run("save", attempt);
  assert.throws(() => b.run("save", attempt));
  b.run("import", { pack: pack({ ...q, revision: 2, answer: "Updated" }) });
  b.close();
  b = open(file);
  t.after(() => {
    b.close();
    fs.rmSync(dir, { recursive: true });
  });
  const state = b.run("read");
  assert.equal(state.questions.length, 9);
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
