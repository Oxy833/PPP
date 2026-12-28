const Ajv = require("ajv");
const check = new Ajv().compile(require("./schema.json"));
function validate(pack, files = {}) {
  if (!check(pack)) {
    const e = check.errors[0],
      i = e.instancePath.split("/")[2];
    throw Error(
      (pack?.questions?.[i]?.id || "Pack") +
        " " +
        e.instancePath +
        " " +
        e.message,
    );
  }
  const seen = new Set();
  return pack.questions.map((q) => {
    const fail = (m) => {
      throw Error(q.id + ": " + m);
    };
    if (seen.has(q.id)) fail("Repeated ID in batch");
    seen.add(q.id);
    if (q.marking.reduce((sum, row) => sum + row.marks, 0) !== q.marks)
      fail("Mark totals disagree");
    if (
      new Set(q.options.map((x) => x.trim().toLowerCase())).size !==
      q.options.length
    )
      fail("Repeated options");
    const images = q.media.map((m) => {
      const src = files[m.path];
      if (
        typeof src !== "string" ||
        !/^data:image\/(png|jpeg);base64,(iVBORw0KGgo|\/9j\/)[a-zA-Z0-9+/=]+$/.test(
          src,
        )
      )
        fail("Missing or invalid " + m.path);
      return src;
    });
    return { ...q, images };
  });
}
module.exports = validate;
if (require.main === module) {
  const fs = require("node:fs"),
    path = require("node:path");
  const file = process.argv[2] || "starter.json",
    files = {};
  const dir = path.join(path.dirname(file), "media");
  if (fs.existsSync(dir))
    for (const name of fs.readdirSync(dir))
      if (/^[\w-]+\.(png|jpe?g)$/.test(name))
        files["media/" + name] =
          "data:image/" +
          (name.endsWith(".png") ? "png" : "jpeg") +
          ";base64," +
          fs.readFileSync(path.join(dir, name), "base64");
  console.log(
    validate(JSON.parse(fs.readFileSync(file, "utf8")), files).length,
    "valid questions",
  );
}
