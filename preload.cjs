const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("bank", (op, data) =>
  ipcRenderer.invoke("bank", op, data),
);
contextBridge.exposeInMainWorld("saveJSON", (name, data) =>
  ipcRenderer.invoke("export", name, data),
);
