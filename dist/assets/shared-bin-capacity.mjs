import {createFullGLB} from './full-glb-capacity.mjs';
import I from './shared-bin-capacity-index.mjs';
import {inflateVerifiedShard} from './shared-bin-capacity-inflate.mjs';
import {sha256,createSharedBinLoader} from './shared-bin.mjs';
export const capacityIndex=I;
const byName=new Map(I.records.map(r=>[r.wrapperAsset,r]));
export const capacityNames=new Set(byName.keys());
export function createCapacityShared({base='assets/',fetchImpl=globalThis.fetch,cryptoImpl=globalThis.crypto,forceFallback=false}={}){
 const full=createFullGLB({base,fetchImpl,cryptoImpl,forceFallback});
 const pending=new Map(),fetchBytes=async name=>{if(full.has(name))return full.bytes(name);const r=await fetchImpl(base+name);if(!r.ok)throw new Error('Capacity asset HTTP '+r.status);return r.arrayBuffer()};
 const get=src=>{let task=pending.get(src);if(!task){task=(async()=>{const g=I.groups[src],b=await fetchBytes(g.file),decoded=await inflateVerifiedShard(b,g,cryptoImpl,forceFallback);const j=JSON.parse(new TextDecoder().decode(decoded)),expected=I.records.filter(r=>r.sourceAsset===src);if(j.schema!=='iv-shared-bin-recipe-v1'||j.records.length!==g.count||!j.records.every((r,i)=>['sourceAsset','wrapperAsset','sourceSHA256','wrapperSHA256','wrapperBytes'].every(k=>r[k]===expected[i][k])))throw Error('Capacity manifest index mismatch');return createSharedBinLoader({recipes:j.records,fetchBytes,cryptoImpl})})().catch(e=>{pending.delete(src);throw e});pending.set(src,task)}return task};
 return {has:name=>capacityNames.has(name),async bytes(name){const r=byName.get(name);if(!r)throw Error('Unknown capacity wrapper');return (await get(r.sourceAsset)).bytes(name)},async parse(name,loader,basePath=base){return loader.parseAsync(await this.bytes(name),basePath)},clear(){pending.clear();full.clear()}};
}
