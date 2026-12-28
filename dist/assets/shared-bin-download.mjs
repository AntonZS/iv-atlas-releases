import {createSharedBinLoader} from './shared-bin.mjs';
export async function verifiedDownload(name,shared,documentImpl=document,urlImpl=URL,schedule=globalThis.setTimeout){
 const data=await shared.bytes(name);const blob=new Blob([data],{type:'model/gltf-binary'});const url=urlImpl.createObjectURL(blob);
 const link=documentImpl.createElement('a');link.href=url;link.download=name;link.hidden=true;documentImpl.body.append(link);
 try{link.click()}finally{link.remove();schedule(()=>urlImpl.revokeObjectURL(url),30000)}
}
export function bindSharedDownloads(documentImpl,fetchImpl=globalThis.fetch,cryptoImpl=globalThis.crypto,downloadImpl=verifiedDownload){
 let pending;const get=()=>pending||=(async()=>{const r=await fetchImpl('./shared-bin-g-recipes.json');if(!r.ok)throw new Error('Recipe HTTP '+r.status);const j=await r.json();return createSharedBinLoader({recipes:j.records,cryptoImpl,fetchBytes:async name=>{const p=await fetchImpl('./'+name);if(!p.ok)throw new Error('Original model HTTP '+p.status);return p.arrayBuffer()}})})().catch(e=>{pending=null;throw e});
 for(const b of documentImpl.querySelectorAll('[data-shared-download]')){
  const name=b.dataset.sharedDownload,n=documentImpl.createElement('span');n.setAttribute('role','status');b.after(n);b.disabled=false;
  b.addEventListener('click',async()=>{b.disabled=true;n.textContent=' Проверяем исходный файл и собираем GLB…';try{const shared=await get();await downloadImpl(name,shared,documentImpl);n.textContent=' GLB готов, SHA-256 проверен.'}catch(e){n.textContent=' Не удалось проверить GLB. Повторите загрузку или откройте исходный ансамбль по паспорту.';console.error(e)}finally{b.disabled=false}});
 }
}
if(typeof document!=='undefined')bindSharedDownloads(document);
