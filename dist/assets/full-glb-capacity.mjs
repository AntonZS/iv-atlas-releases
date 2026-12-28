import I from './full-glb-capacity-index.mjs';
import {inflateVerifiedShard} from './shared-bin-capacity-inflate.mjs';
export const fullGLBIndex=I;
export const fullGLBNames=new Set(Object.keys(I.records));
export function createFullGLB({base='./',fetchImpl=globalThis.fetch,cryptoImpl=globalThis.crypto,forceFallback=false,index=I}={}){
 const pending=new Map();
 const has=name=>Object.hasOwn(index.records,name);
 const bytes=name=>{
  if(!has(name))return Promise.reject(Error('Unknown exact local GLB'));
  let p=pending.get(name);if(!p){p=(async()=>{
   const g=index.records[name],r=await fetchImpl(base+g.file);if(!r.ok)throw Error('Exact local GLB HTTP '+r.status);
   const data=await inflateVerifiedShard(await r.arrayBuffer(),g,cryptoImpl,forceFallback);
   const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
   if(data.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==data.byteLength)throw Error('Invalid decoded local GLB header');
   return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
  })().catch(e=>{pending.delete(name);throw e});pending.set(name,p)}return p;
 };
 return {has,bytes,parse:async(name,loader,path=base)=>loader.parseAsync(await bytes(name),path),clear:()=>pending.clear()};
}
