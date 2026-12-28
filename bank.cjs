const { DatabaseSync } = require("node:sqlite");
const { isDeepStrictEqual } = require("node:util");
const validate = require("./validate.cjs");
function open(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS questions(id TEXT, revision INTEGER, body TEXT NOT NULL, PRIMARY KEY(id,revision));
 CREATE INDEX IF NOT EXISTS subjects ON questions(json_extract(body,'$.subject'),json_extract(body,'$.board'));
 CREATE TABLE IF NOT EXISTS attempts(uid TEXT PRIMARY KEY,id TEXT,revision INTEGER,body TEXT NOT NULL,FOREIGN KEY(id,revision) REFERENCES questions(id,revision));`);
  const rows = (table) =>
    db
      .prepare("SELECT body FROM " + table + " ORDER BY rowid")
      .all()
      .map((r) => JSON.parse(r.body));
  const read = () => ({
    questions: rows("questions"),
    attempts: rows("attempts"),
  });
  function transaction(work) {
    db.exec("BEGIN IMMEDIATE");
    try {
      work();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const insert = (q) =>
    db
      .prepare("INSERT INTO questions VALUES(?,?,?)")
      .run(q.id, q.revision, JSON.stringify(q));
  function review({ pack, files }) {
    const all = rows("questions"),
      seen = new Set();
    const norm = (q) => q.stem.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    return validate(pack, files).map((q) => {
      const old = all.filter((x) => x.id === q.id);
      const same = old.find((x) => x.revision === q.revision);
      if (same && !isDeepStrictEqual(q, same))
        throw Error(q.id + ": conflicting revision. Increase revision.");
      if (!same && old.some((x) => x.revision > q.revision))
        throw Error(q.id + ": outdated revision");
      const key = norm(q);
      const duplicate =
        seen.has(key) ||
        all.some(
          (x) =>
            x.id !== q.id &&
            (norm(x) === key ||
              (q.source &&
                q.board === x.board &&
                q.specification === x.specification &&
                isDeepStrictEqual(q.source, x.source))),
        );
      seen.add(key);
      return {
        q,
        status: same ? "Unchanged" : old.length ? "Update" : "New",
        duplicate,
      };
    });
  }
  function save(a) {
    const row = db
      .prepare("SELECT body FROM questions WHERE id=? AND revision=?")
      .get(a.id, a.revision);
    if (!row) throw Error("Unknown revision");
    const q = JSON.parse(row.body);
    if (
      !Number.isInteger(a.score) ||
      a.score < 0 ||
      a.score > q.marks ||
      typeof a.note !== "string" ||
      !Array.isArray(a.errors) ||
      !a.errors.every((x) => typeof x === "string") ||
      typeof a.uid !== "string" ||
      typeof a.session !== "string" ||
      !Number.isFinite(Date.parse(a.date)) ||
      (q.type === "mcq"
        ? !["A", "B", "C", "D"].includes(a.choice)
        : a.choice !== null)
    )
      throw Error("Invalid attempt");
    db.prepare("INSERT INTO attempts VALUES(?,?,?,?)").run(
      a.uid,
      a.id,
      a.revision,
      JSON.stringify(a),
    );
  }
  function run(op, data) {
    switch (op) {
      case "read":
        break;
      case "preview":
        return review(data);
      case "import":
        transaction(() =>
          review(data).forEach(({ q, status }) => {
            if (status !== "Unchanged") insert(q);
          }),
        );
        break;
      case "save":
        save(data);
        break;
      case "restore":
        transaction(() => {
          if (
            data.format !== "papertrail-1" ||
            !data.questions?.length ||
            !Array.isArray(data.attempts)
          )
            throw Error("Invalid backup");
          db.exec("DELETE FROM attempts; DELETE FROM questions");
          for (const item of data.questions) {
            const { images, ...q } = item;
            const files = Object.fromEntries(
              q.media.map((m, i) => [m.path, images[i]]),
            );
            insert(validate({ schemaVersion: 1, questions: [q] }, files)[0]);
          }
          data.attempts.forEach(save);
        });
        break;
      default:
        throw Error("Unknown operation");
    }
    return read();
  }
  if (!db.prepare("SELECT 1 FROM questions LIMIT 1").get())
    run("import", { pack: require("./starter.json") });
  return { run, close: () => db.close() };
}
module.exports = open;
