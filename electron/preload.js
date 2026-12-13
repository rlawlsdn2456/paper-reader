// 화면 쪽에 꼭 필요한 기능만 넘긴다: 폴더 목록, 논문 파일 읽기, Claude API 호출.
const { contextBridge, ipcRenderer } = require('electron');
const info = ipcRenderer.sendSync('pr:info');
contextBridge.exposeInMainWorld('paperDesk', {
  platform: info.platform, homedir: info.homedir,
  readdir: p => ipcRenderer.invoke('pr:readdir', p),
  readFile: p => ipcRenderer.invoke('pr:readFile', p),
  exists: p => ipcRenderer.invoke('pr:exists', p),
  api: (body, headers) => ipcRenderer.invoke('pr:api', body, headers),
});
