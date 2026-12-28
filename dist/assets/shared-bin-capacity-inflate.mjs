import {sha256} from './shared-bin.mjs';
export async function inflateVerifiedShard(data,g,cryptoImpl=globalThis.crypto,forceFallback=false){
 const compressed=new Uint8Array(data);
 if(g.encoding!=='gzip'||!Number.isSafeInteger(g.bytes)||g.bytes<1||g.bytes>32*1024*1024||!Number.isSafeInteger(g.compressedBytes)||g.compressedBytes<1||compressed.byteLength!==g.compressedBytes||await sha256(compressed,cryptoImpl)!==g.compressedSHA256)throw Error('Capacity compressed manifest SHA/length mismatch');
 let decoded;
 if(!forceFallback&&typeof DecompressionStream==='function'){
  const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();decoded=new Uint8Array(g.bytes);let at=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;if(at+value.byteLength>g.bytes)throw Error('Capacity decoded manifest length mismatch');decoded.set(value,at);at+=value.byteLength}if(at!==g.bytes)throw Error('Capacity decoded manifest length mismatch')}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
 }else{
  const {gunzipSync}=await import('./shared-bin-capacity-fflate.mjs');decoded=gunzipSync(compressed,{out:new Uint8Array(g.bytes)});
 }
 if(decoded.byteLength!==g.bytes||await sha256(decoded,cryptoImpl)!==g.sha256)throw Error('Capacity decoded manifest SHA/length mismatch');
 return decoded;
}
