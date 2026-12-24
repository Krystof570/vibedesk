const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("vibeDeskDesktop", Object.freeze({
  codexStatus: () => ipcRenderer.invoke("vibedesk:codexStatus"),
  testCodex: () => ipcRenderer.invoke("vibedesk:testCodex"),
  askCodex: (prompt) => ipcRenderer.invoke("vibedesk:askCodex", prompt),
  cancelCodex: () => ipcRenderer.invoke("vibedesk:cancelCodex"),
  progress: (callback) => {
    const listen = (_event, phase) => callback(phase);
    ipcRenderer.on("vibedesk:progress", listen);
    return () => ipcRenderer.off("vibedesk:progress", listen);
  },
  info: () => ipcRenderer.invoke("vibedesk:info"),
  openProject: () => ipcRenderer.invoke("vibedesk:openProject"),
  connectProvider: (name, credential) => ipcRenderer.invoke("vibedesk:connectProvider", name, credential),
  disconnectProvider: (name) => ipcRenderer.invoke("vibedesk:disconnectProvider", name),
  agentStatus: () => ipcRenderer.invoke("vibedesk:agentStatus"),
  copyHandoff: (prompt) => ipcRenderer.invoke("vibedesk:copyHandoff", prompt),
}));
