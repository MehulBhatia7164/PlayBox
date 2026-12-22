const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('playbox', {
  min: () => ipcRenderer.send('win:min'),
  max: () => ipcRenderer.send('win:max'),
  close: () => ipcRenderer.send('win:close'),

  loadLib: () => ipcRenderer.invoke('lib:load'),
  saveLib: (d) => ipcRenderer.invoke('lib:save', d),
  saveLibSync: (d) => ipcRenderer.sendSync('lib:saveSync', d),
  paths: () => ipcRenderer.invoke('app:paths'),
  getLocal: () => ipcRenderer.invoke('local:get'),
  setLocal: (p) => ipcRenderer.invoke('local:set', p),
  setDataDir: () => ipcRenderer.invoke('app:setDataDir'),

  pickFolder: () => ipcRenderer.invoke('dialog:folder'),
  pickAudio: (o) => ipcRenderer.invoke('dialog:audio', o || {}),
  pickImage: () => ipcRenderer.invoke('dialog:image'),
  showInFolder: (p) => ipcRenderer.send('file:show', p),

  scan: (taskId, folder, known) => ipcRenderer.invoke('scan:folder', { taskId, folder, known }),
  readTags: (taskId, paths) => ipcRenderer.invoke('tags:read', { taskId, paths }),
  cancelTask: (id) => ipcRenderer.send('task:cancel', id),
  onProgress: (cb) => ipcRenderer.on('progress', (e, p) => cb(p)),

  search: (q, mode) => ipcRenderer.invoke('meta:search', { q, mode }),
  fetchArt: (url) => ipcRenderer.invoke('meta:art', url),

  exportPlaylist: (pl) => ipcRenderer.invoke('playlist:export', pl),
  importPlaylist: () => ipcRenderer.invoke('playlist:import'),

  artistInfo: (name) => ipcRenderer.invoke('meta:artist', name),
  linkDownload: (taskId, url, mode, folder) => ipcRenderer.invoke('linkdl:run', { taskId, url, mode, folder })
});
