import {createFullGLB} from './full-glb-capacity.mjs';
import {verifiedDownload} from './shared-bin-download.mjs';
export function bindFullGLBDownloads(documentImpl,fetchImpl=globalThis.fetch,cryptoImpl=globalThis.crypto,downloadImpl=verifiedDownload,forceFallback=false){
 const shared=createFullGLB({fetchImpl,cryptoImpl,forceFallback});
 for(const b of documentImpl.querySelectorAll('[data-full-glb-download]')){
  const name=b.dataset.fullGlbDownload,n=documentImpl.createElement('span');n.setAttribute('role','status');b.after(n);b.disabled=!shared.has(name);
  b.addEventListener('click',async()=>{b.disabled=true;n.textContent=' Проверяем точный GLB…';try{await downloadImpl(name,shared,documentImpl);n.textContent=' GLB готов, SHA-256 проверен.'}catch(e){n.textContent=' Проверка не удалась. Повторите загрузку.';console.error(e)}finally{b.disabled=false}});
 }
 return shared;
}
if(typeof document!=='undefined')bindFullGLBDownloads(document);
