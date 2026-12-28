const { _electron } = require("playwright-core");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
async function smoke() {
  const profile = fs.mkdtempSync(
    require("node:path").join(require("node:os").tmpdir(), "papertrail-"),
  );
  const app = await _electron.launch({
    executablePath: process.env.PACKAGED_APP,
    args: [
      "--user-data-dir=" + profile,
      ...process.argv.slice(2),
      ...(process.env.PACKAGED_APP ? [] : ["."]),
    ],
    timeout: 15000,
  });
  try {
    const p = await app.firstWindow();
    p.on("pageerror", (e) => console.error(e));
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    p.setDefaultTimeout(4000);
    const click = (name) => p.getByText(name, { exact: true }).first().click();
    if (process.env.CAPTURE) await p.screenshot({ path: process.env.CAPTURE });
    await click("Subject");
    await p.locator(".filters label").filter({ hasText: "Physics" }).click();
    await click("Done");
    assert.equal(await p.locator(".card").count(), 3);
    await click("Clear all");
    await p.locator(".card").nth(1).click();
    await p.locator(".option").nth(1).click();
    await click("Check answer");
    await click("How to recognise the method");
    await click("Save & continue");
    await click("Library");
    await p.locator(".card").first().click();
    await click("Reveal answer");
    await p.locator("input[type=number]").fill("1");
    await click("Arithmetic");
    await p.locator("textarea").fill("private note");
    await click("Save & continue");
    await click("Review progress");
    await p.getByText("2 / 3 marks · 2 attempts").waitFor();
    await app.evaluate(({ dialog }, dir) => {
      dialog.showSaveDialog = async (_win, opts) => ({
        canceled: false,
        filePath: dir + "/" + opts.defaultPath,
      });
    }, profile);
    await click("Export JSON");
    const path = profile + "/revision-report.json";
    async function waitForFile(file) {
      for (let i = 0; i < 50; i++) {
        try {
          JSON.parse(fs.readFileSync(file, "utf8"));
          return;
        } catch {
          await p.waitForTimeout(100);
        }
      }
      throw Error("Missing JSON " + file);
    }
    await waitForFile(path);
    const report = JSON.parse(fs.readFileSync(path, "utf8"));
    assert.equal(report.earned, 2);
    assert.equal(report.errors.Arithmetic, 1);
    assert(!JSON.stringify(report).includes("private note"));
    await click("Library");
    await p.locator(".card").nth(2).click();
    await click("Reveal answer");
    await p.getByText("Model answer").waitFor();
    await click("Skip without saving");
    await click("Data & backup");
    await click("Save backup");
    const backup = profile + "/papertrail-backup.json";
    await waitForFile(backup);
    assert(
      JSON.parse(fs.readFileSync(backup, "utf8")).attempts.some(
        (a) => a.note === "private note",
      ),
    );
    await p.locator("input[type=file]").last().setInputFiles(backup);
    await click("Replace all data");
    await click("Backup restored");
    await click("Data & backup");
    await p.locator("input[type=file]").first().setInputFiles("starter.json");
    await click("Confirm import");
    await click("Question pack imported");
    await p.reload();
    await click("Progress");
    await p.getByText("2 / 3 marks · 2 attempts").waitFor();
    console.log("Electron smoke passed");
  } finally {
    await app.close();
  }
}
smoke().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
