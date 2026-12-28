import {createCapacityShared} from './shared-bin-capacity.mjs';
import {verifiedDownload} from './shared-bin-download.mjs';
export function bindCapacityDownloads(documentImpl,fetchImpl=globalThis.fetch,cryptoImpl=globalThis.crypto,downloadImpl=verifiedDownload){
 const shared=createCapacityShared({base:'./',fetchImpl,cryptoImpl});
 for(const b of documentImpl.querySelectorAll('[data-capacity-download]')){
  const name=b.dataset.capacityDownload,n=documentImpl.createElement('span');n.setAttribute('role','status');b.after(n);b.disabled=false;
  b.addEventListener('click',async()=>{b.disabled=true;n.textContent=' Проверяем исходный GLB и собираем точную копию…';try{await downloadImpl(name,shared,documentImpl);n.textContent=' GLB готов, SHA-256 проверен.'}catch(e){n.textContent=' Не удалось проверить GLB. Повторите загрузку или откройте исходную модель по паспорту.';console.error(e)}finally{b.disabled=false}});
 }
}
if(typeof document!=='undefined')bindCapacityDownloads(document);
