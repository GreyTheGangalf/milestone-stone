// Milestone Stone — bridge between the setup window (setup.html) and main.js (v0.8).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('setupAPI', {
  // { lang, language, login, scope, canList, clientId, watched }
  info: () => ipcRenderer.invoke('setup:info'),
  setLanguage: (choice) => ipcRenderer.invoke('setup:language', choice),
  // Starts "Connect with GitHub". Resolves to { userCode, verificationUri } or { error }.
  connect: (includePrivate) => ipcRenderer.invoke('setup:connect', includePrivate),
  reopen: () => ipcRenderer.invoke('setup:reopen'),
  cancel: () => ipcRenderer.send('setup:cancel'),
  disconnect: () => ipcRenderer.invoke('setup:disconnect'),
  // { repos: [{ repo, private, branch, pushedAt, description }] } or { error }
  repos: () => ipcRenderer.invoke('setup:repos'),
  hasPlan: (repo, branch) => ipcRenderer.invoke('setup:has-plan', repo, branch),
  createPlan: (repo, branch) => ipcRenderer.send('setup:create-plan', repo, branch),
  copy: (text) => ipcRenderer.send('setup:copy', text),
  open: (url) => ipcRenderer.send('setup:open', url),
  save: (names) => ipcRenderer.invoke('setup:save', names),
  close: () => ipcRenderer.send('setup:close'),
  // The device flow ended: { ok, login } or { ok: false, code, message }
  onAuth: (cb) => ipcRenderer.on('setup:auth', (_e, data) => cb(data)),
  onLanguage: (cb) => ipcRenderer.on('setup:lang', (_e, lang) => cb(lang))
});