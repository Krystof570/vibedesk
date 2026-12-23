const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("vibeDeskDesktop", Object.freeze({
  info: () => ipcRenderer.invoke("vibedesk:info"),
  openProject: () => ipcRenderer.invoke("vibedesk:openProject"),
  connectProvider: (name, credential) => ipcRenderer.invoke("vibedesk:connectProvider", name, credential),
  disconnectProvider: (name) => ipcRenderer.invoke("vibedesk:disconnectProvider", name),
  agentStatus: () => ipcRenderer.invoke("vibedesk:agentStatus"),
  copyHandoff: (prompt) => ipcRenderer.invoke("vibedesk:copyHandoff", prompt),
}));
