const { DatabaseSync } = require("node:sqlite");
const { isDeepStrictEqual } = require("node:util");
const validate = require("./validate.cjs");
function open(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS questions(id TEXT, revision INTEGER, body TEXT NOT NULL, PRIMARY KEY(id,revision));
 CREATE INDEX IF NOT EXISTS subjects ON questions(json_extract(body,'$.subject'),json_extract(body,'$.board'));
 CREATE TABLE IF NOT EXISTS attempts(uid TEXT PRIMARY KEY,id TEXT,revision INTEGER,body TEXT NOT NULL,FOREIGN KEY(id,revision) REFERENCES questions(id,revision));`);
  db.exec(
    "CREATE TABLE IF NOT EXISTS packs(key TEXT PRIMARY KEY, body TEXT NOT NULL)",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS bank_setup(initialized INTEGER PRIMARY KEY)",
  );
  const rows = (table) =>
    db
      .prepare("SELECT body FROM " + table + " ORDER BY rowid")
      .all()
      .map((r) => JSON.parse(r.body));
  const read = () => ({
    questions: rows("questions"),
    attempts: rows("attempts"),
    packs: rows("packs"),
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

  const starter = require("./starter.json");
  const ref = (q) => q.id + "@" + q.revision;
  function putPack(pack) {
    if (
      ![pack.key, pack.name, pack.filename, pack.description].every(
        (v) => typeof v === "string" && v.trim(),
      ) ||
      typeof pack.enabled !== "boolean" ||
      !Array.isArray(pack.refs) ||
      !pack.refs.length ||
      new Set(pack.refs).size !== pack.refs.length ||
      !pack.refs.every((r) => typeof r === "string")
    )
      throw Error("Invalid bank metadata");
    db.prepare(
      "INSERT INTO packs VALUES(?,?) ON CONFLICT(key) DO UPDATE SET body=excluded.body",
    ).run(pack.key, JSON.stringify(pack));
  }
  function register({ pack, filename, name, description }, questions) {
    const bundled =
      pack === starter ||
      (filename === "starter.json" && isDeepStrictEqual(pack, starter));
    filename ||= bundled ? "starter.json" : "questions.json";
    const refs = questions.map(ref);
    const key = bundled
      ? "starter"
      : JSON.stringify([filename, questions.map((q) => q.id).sort()]);
    putPack({
      key,
      filename,
      refs,
      enabled: true,
      name: name || pack.name || filename.replace(/\.json$/i, ""),
      description:
        description ||
        pack.description ||
        [...new Set(questions.map((q) => q.subject))].join(", ") + " questions",
    });
  }
  // The original database kept no file names. Recover the examples separately
  // and retain every other question under one switch, including custom edits.
  function migrate() {
    const old = rows("questions");
    const examples = [],
      legacy = [];
    for (const q of validate(starter)) {
      const current = old
        .filter((x) => x.id === q.id)
        .sort((a, b) => b.revision - a.revision)[0];
      if (!current && old.length) continue;
      if (
        current &&
        !isDeepStrictEqual(current, q) &&
        !(
          current.revision === 1 &&
          current.stem === q.stem &&
          current.origin === "ai_generated"
        )
      )
        continue;
      if (!current || current.revision < q.revision) insert(q);
      examples.push(q);
    }
    const ids = new Set(examples.map((q) => q.id));
    for (const q of old) if (!ids.has(q.id)) legacy.push(ref(q));
    if (examples.length) register({ pack: starter }, examples);
    if (legacy.length)
      putPack({
        key: "legacy",
        name: "Earlier imports",
        filename: "Original files unknown",
        description: "Questions imported before file tracking was added.",
        enabled: true,
        refs: legacy,
      });
  }
  function run(op, data) {
    switch (op) {
      case "read":
        break;
      case "preview":
        return review(data);
      case "import":
        transaction(() => {
          const items = review(data);
          for (const { q, status } of items)
            if (status !== "Unchanged") insert(q);
          register(
            data,
            items.map((item) => item.q),
          );
        });
        break;
      case "toggle":
        transaction(() => {
          const pack = rows("packs").find((p) => p.key === data.key);
          if (!pack) throw Error("Unknown question bank");
          putPack({ ...pack, enabled: data.enabled });
        });
        break;
      case "deleteBank":
        transaction(() => {
          const packs = rows("packs");
          const pack = packs.find((entry) => entry.key === data.key);
          if (!pack) throw Error("Unknown question bank");
          const retained = new Set([
            ...packs
              .filter((entry) => entry.key !== pack.key)
              .flatMap((entry) => entry.refs),
            ...rows("attempts").map(ref),
          ]);
          const remove = db.prepare(
            "DELETE FROM questions WHERE id=? AND revision=?",
          );
          db.prepare("DELETE FROM packs WHERE key=?").run(pack.key);
          for (const key of pack.refs) {
            if (retained.has(key)) continue;
            const [id, revision] = key.split("@");
            remove.run(id, Number(revision));
          }
        });
        break;
      case "deleteAttempts":
        transaction(() => {
          if (!Array.isArray(data)) throw Error("Invalid attempt list");
          const remove = db.prepare("DELETE FROM attempts WHERE uid=?");
          for (const uid of data) {
            if (typeof uid !== "string" || !remove.run(uid).changes)
              throw Error("Unknown attempt");
          }
        });
        break;
      case "save":
        save(data);
        break;
      case "restore":
        transaction(() => {
          if (
            data.format !== "papertrail-1" ||
            !Array.isArray(data.questions) ||
            !Array.isArray(data.attempts)
          )
            throw Error("Invalid backup");
          db.exec(
            "DELETE FROM packs; DELETE FROM attempts; DELETE FROM questions",
          );
          for (const item of data.questions) {
            const { images, ...q } = item;
            const files = Object.fromEntries(
              q.media.map((m, i) => [m.path, images[i]]),
            );
            insert(validate({ schemaVersion: 1, questions: [q] }, files)[0]);
          }
          data.attempts.forEach(save);
          if (data.packs === undefined) migrate();
          else {
            if (!Array.isArray(data.packs)) throw Error("Missing banks");
            const valid = new Set(data.questions.map(ref));
            for (const p of data.packs) {
              if (!p.refs.every((r) => valid.has(r)))
                throw Error("Missing question in backup");
              putPack(p);
            }
            if (rows("packs").length !== data.packs.length)
              throw Error("Duplicate bank");
          }
          extendStarter();
        });
        break;
      default:
        throw Error("Unknown operation");
    }
    return read();
  }
  if (!db.prepare("SELECT 1 FROM bank_setup").get()) {
    transaction(() => {
      if (!db.prepare("SELECT 1 FROM packs LIMIT 1").get()) migrate();
      db.exec("INSERT INTO bank_setup VALUES (1)");
    });
  }
  // Extend only the bundled bank. Preserve its switch and all existing revisions.
  function extendStarter() {
    const bundled = rows("packs").find((p) => p.key === "starter");
    if (!bundled) return;
    const additions = validate(starter).filter(
      (q) =>
        q.id.startsWith("papertrail-fm-") && !bundled.refs.includes(ref(q)),
    );
    for (const q of additions) {
      const old = db
        .prepare("SELECT body FROM questions WHERE id=? AND revision=?")
        .get(q.id, q.revision);
      if (old && !isDeepStrictEqual(JSON.parse(old.body), q)) continue;
      if (!old) insert(q);
      bundled.refs.push(ref(q));
    }
    if (additions.length)
      putPack({
        ...bundled,
        description: bundled.description.startsWith("Eight worked examples")
          ? starter.description
          : bundled.description,
      });
  }
  transaction(extendStarter);
  return { run, close: () => db.close() };
}
module.exports = open;
