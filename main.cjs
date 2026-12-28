const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("node:path");
// Keep the existing database and Chromium preferences across the display name change.
if (!app.commandLine.hasSwitch("user-data-dir")) {
  const previous = path.join(app.getPath("appData"), "Papertrail");
  if (require("node:fs").existsSync(previous)) {
    app.setPath("userData", previous);
    app.setPath("sessionData", previous);
  }
}
app.whenReady().then(() => {
  const bank = require("./bank.cjs")(
    path.join(app.getPath("userData"), "revision.sqlite"),
  );
  const win = new BrowserWindow({
    backgroundColor: "#111414",
    width: 1300,
    height: 880,
    minWidth: 780,
    minHeight: 600,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  ipcMain.handle("bank", (e, op, data) => {
    if (e.senderFrame !== win.webContents.mainFrame)
      throw Error("Unexpected frame");
    return bank.run(op, data);
  });
  app.on("before-quit", () => bank.close());
  ipcMain.handle("export", async (e, name, data) => {
    if (
      e.senderFrame !== win.webContents.mainFrame ||
      !["revision-report", "past-paper-practice-backup"].includes(name)
    )
      throw Error("Invalid export");
    const result = await dialog.showSaveDialog(win, {
      defaultPath: name + ".json",
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (result.canceled) return false;
    await require("node:fs/promises").writeFile(
      result.filePath,
      JSON.stringify(data, null, name === "revision-report" ? 0 : 2),
      { mode: 0o600 },
    );
    return true;
  });
  win.loadFile("dist/index.html");
});
app.on("window-all-closed", () => app.quit());
