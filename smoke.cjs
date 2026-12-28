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
    async function capture(name) {
      if (process.env.CAPTURE) {
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({
          path: process.env.CAPTURE + name + ".png",
          fullPage: true,
        });
      }
    }
    await p.locator(".card").first().waitFor();
    await capture("library");
    assert.equal(await p.locator("html").getAttribute("data-theme"), "dark");
    await click("Settings");
    await click("Light theme");
    await p.reload();
    await click("Settings");
    await click("Dark theme");
    await click("Library");
    assert.equal(
      await p.locator(".filters summary").filter({ hasText: "Origin" }).count(),
      0,
    );
    assert.equal(await p.locator("abbr").count(), 0);
    await click("Start revision");
    await p.getByLabel("Number of questions").fill("2");
    await capture("setup");
    const planned = await p
      .locator(".planned li")
      .evaluateAll((rows) => rows.map((r) => r.dataset.id));
    assert.equal(planned.length, 2);
    await click("Begin");
    await click("Question 1 of 2");
    assert.equal(await p.locator(".paper").getAttribute("data-id"), planned[0]);
    await p.locator(".steps button").nth(1).click();
    await p.locator(".steps button").first().click();
    await click("Skip");
    await click("Question 2 of 2");
    assert.equal(await p.locator(".paper").getAttribute("data-id"), planned[1]);
    await click("Skip");
    await click("New session");
    await click("Time");
    await p.getByLabel("Minutes").fill("1");
    await click("Begin");
    await p.getByRole("timer").waitFor();
    await p.evaluate(() => {
      const now = Date.now();
      Date.now = () => now + 61000;
    });
    await p.getByText(/Time’s up/).waitFor();
    await click("Skip");
    await p.getByText("Session complete").waitFor();
    await p.reload();
    await click("Start revision");
    await click("Time");
    await click("At the end of the set");
    await p.getByLabel("Minutes").fill("1");
    await p.getByPlaceholder("Search question text…").fill("derivative");
    await click("Begin");
    await p.locator(".option").nth(1).click();
    assert.equal(await p.locator("abbr,.solution").count(), 0);
    await click("Next question");
    await click("Keep working");
    assert.equal(
      await p.locator(".option").nth(1).getAttribute("aria-pressed"),
      "true",
    );
    await click("Finish set");
    await click("Submit & review");
    await p.locator(".solution").waitFor();
    assert.equal(await p.getByRole("timer").count(), 0);
    await click("Skip without saving");
    await click("New session");
    await p.getByPlaceholder("Search question text…").fill("momentum");
    await click("Begin");
    await click("Mark attempted");
    await p.evaluate(() => {
      const now = Date.now();
      Date.now = () => now + 61000;
    });
    await p.getByText(/Time’s up/).waitFor();
    await p.locator(".solution").waitFor();
    await click("Skip without saving");
    await p.reload();
    await click("Topic");
    await p
      .locator(".filters>details[open] .group summary")
      .filter({ hasText: "Further Maths" })
      .click();
    await p
      .locator(".filters>details[open] label")
      .filter({ hasText: "Matrices" })
      .click();
    await p.locator(".filters>.pinned>summary").click();
    await p.locator(".search input").click();
    assert.equal(await p.locator(".filters>.pinned[open]").count(), 1);
    assert.equal(await p.locator(".card").count(), 1);
    await click("Clear all");
    await click("Module");
    await p
      .locator(".filters>details[open] .group summary")
      .filter({ hasText: "Further Maths" })
      .click();
    await p
      .locator(".filters>details[open] .group label")
      .filter({ hasText: "Core pure mathematics" })
      .click();
    await p.locator(".filters>.pinned>summary").click();
    await p.locator(".search input").click();
    assert.equal(await p.locator(".filters>.pinned[open]").count(), 1);
    assert.equal(await p.locator(".card").count(), 2);
    await click("Clear all");
    await p
      .locator(".filters>details>summary")
      .filter({ hasText: "Subject" })
      .click();
    await p.locator(".filters label").filter({ hasText: "Physics" }).click();
    await p.locator(".filters>.pinned>summary").click();
    await p.locator(".search input").click();
    assert.equal(await p.locator(".filters>.pinned[open]").count(), 1);
    assert.equal(await p.locator(".card").count(), 3);
    await click("Clear all");
    await p.locator(".card").nth(1).click();
    assert.equal(await p.locator("abbr").count(), 0);
    await p.locator(".option").nth(1).click();
    await click("Check answer");
    await click("How to recognise the method");
    await p
      .locator(".solution abbr")
      .filter({ hasText: /chain rule/i })
      .first()
      .hover();
    await p.getByRole("tooltip").waitFor();
    await capture("answer");
    assert.equal(
      await p.locator(".solution summary").first().textContent(),
      "Mark scheme",
    );
    await click("Save & return");
    await p.locator(".best").filter({ hasText: "1/1" }).waitFor();
    await p.locator(".card").first().click();
    await click("Reveal answer");
    await p.locator("input[type=number]").fill("1");
    await click("Arithmetic");
    await p.locator("textarea").fill("private note");
    await click("Save & return");
    await click("Progress");
    await p.getByText("2 / 3", { exact: true }).waitFor();
    await capture("progress");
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
    assert.equal(report.length, 2);
    assert.equal(report[0].answers[0].choice, "B");
    assert.equal(report[1].answers[0].errors[0], "Arithmetic");
    assert(
      !/uid|session|revision|questionKey|date/.test(JSON.stringify(report)),
    );
    assert(!JSON.stringify(report).includes("private note"));
    await click("Library");
    assert.deepEqual(
      await p
        .locator(".card")
        .evaluateAll((cards) => cards.slice(-2).map((c) => c.id)),
      ["card-demo-001", "card-demo-002"],
    );
    await p.locator("#card-demo-003").click();
    await click("Reveal answer");
    await p.getByText("Model answer").waitFor();
    await click("Skip without saving");
    await click("Data & backup");
    await p.getByRole("switch").first().click();
    await click("Library");
    await p.getByText("0 questions", { exact: true }).waitFor();
    await click("Data & backup");
    await p.getByRole("switch").first().click();
    await click("Save backup");
    const backup = profile + "/past-paper-practice-backup.json";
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
    await p.getByText("2 / 3", { exact: true }).waitFor();
    await click("Library");
    const last = p.locator("#card-papertrail-fm-10");
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const top = await p.evaluate(() => scrollY);
    assert(top > 0);
    for (const score of ["2", "1"]) {
      await last.click();
      await click("Reveal answer");
      await p.locator("input[type=number]").fill(score);
      await click("Save & return");
      await p.locator(".best").filter({ hasText: "2/2" }).waitFor();
      assert.equal(await p.evaluate(() => scrollY), top);
    }
    await p.locator("aside").getByText("Missed marks").click();
    await p
      .locator(".retry")
      .filter({ hasText: "momentum" })
      .getByText("Review missed attempt")
      .click();
    await p
      .locator(".retry .solution")
      .filter({ hasText: "east" })
      .first()
      .waitFor({ state: "attached" });
    await p
      .locator(".retry")
      .filter({ hasText: "momentum" })
      .getByText("Retry", { exact: true })
      .click();
    await click("Reveal answer");
    await p.locator("input[type=number]").fill("2");
    await click("Save & return");
    await p.locator(".subjects button").filter({ hasText: "Mastered" }).click();
    await p.locator(".retry").filter({ hasText: "momentum" }).waitFor();
    await click("Progress");
    await p.locator(".subjects").getByText("Physics").click();
    await p.getByLabel("Time range").selectOption("Custom");
    await p.getByLabel("From").fill("2099-01-01");
    await p.getByText(/No attempts in this selection/).waitFor();
    await p.getByLabel("Time range").selectOption("Today");
    await p.getByText("3 / 4", { exact: true }).waitFor();
    const total = await p.evaluate(
      async () => (await window.bank("read")).attempts.length,
    );
    await click("Settings");
    await p.getByRole("switch", { name: "Record progress" }).click();
    await p
      .getByRole("switch", { name: "Hide AI-generated questions" })
      .click();
    await p.reload();
    await p.getByText(/No past papers available/).waitFor();
    assert.equal(await p.locator(".card").count(), 0);
    await p.locator("aside").getByText("Settings").click();
    await p
      .getByRole("switch", { name: "Hide AI-generated questions" })
      .click();
    await click("Library");
    await p.locator("#card-demo-001").click();
    await click("Reveal answer");
    assert.equal(
      await p.locator(".scoring input,.scoring textarea").count(),
      0,
    );
    await click("Return to Library");
    assert.equal(
      await p.evaluate(async () => (await window.bank("read")).attempts.length),
      total,
    );
    await p.locator("aside").getByText("Settings").click();
    await p.getByRole("switch", { name: "Record progress" }).click();
    await click("Data & backup");
    const sample = {
      name: "Test bank",
      description: "A single question",
      schemaVersion: 1,
      questions: [
        {
          ...require("./starter.json").questions[0],
          id: "custom",
          glossary: { ball: "A round object." },
        },
      ],
    };
    await p
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "test.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(sample)),
      });
    await click("Confirm import");
    await click("Question pack imported");
    await click("Data & backup");
    await p.getByRole("switch", { name: "A-level essentials" }).first().click();
    await click("Library");
    await p.reload();
    await p.getByText("1 question", { exact: true }).waitFor();
    assert.equal(await p.locator(".filters summary").count(), 0);
    await p.locator(".card").click();
    assert.equal(await p.locator("abbr").count(), 0);
    await click("Reveal answer");
    await p.locator("abbr").filter({ hasText: "ball" }).focus();
    await p.getByText("A round object.").waitFor();
    await click("Data & backup");
    const large = {
      ...sample,
      name: "Navigation",
      questions: Array.from({ length: 19 }, (_, i) => ({
        ...sample.questions[0],
        id: "nav-" + i,
      })),
    };
    await p
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "nav.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(large)),
      });
    await click("Confirm import");
    await click("Question pack imported");
    await click("Start revision");
    await p.getByLabel("Number of questions").fill("19");
    await click("Begin");
    const dots = p.locator(".steps button");
    assert.equal(await dots.count(), 19);
    await dots.last().click();
    await click("Reveal answer");
    await p.locator(".scoring input").fill("2");
    await dots.first().click();
    assert.equal(await p.locator(".solution").count(), 0);
    await dots.last().click();
    assert.equal(await p.locator(".scoring input").inputValue(), "2");
    await click("Save & continue");
    await dots.last().click();
    await p.getByText("Saved · 2 / 2").waitFor();
    await click("Start revision");
    await p.getByLabel("Number of questions").fill("20");
    await click("Begin");
    await p.locator(".steps select").selectOption("19");
    await p.getByText("Question 20 of 20").waitFor();
    assert.equal(await dots.count(), 0);
    console.log("Electron smoke passed");
  } finally {
    await app.close();
  }
}
smoke().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
