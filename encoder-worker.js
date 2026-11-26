'use strict';
const tick=()=>new Promise(r=>setTimeout(r,0));
const check=()=>{};
importScripts('codec.js');
let encoder;
self.onmessage=async({data:m})=>{
  try{
    if(m.type==='init'){encoder=m.format==='tiff'?new StreamTIFF(m.w,m.h):new StreamJPEG(m.w,m.h);self.postMessage({type:'ready'})}
    else if(m.type==='band'){await encoder.band(new Uint8ClampedArray(m.buffer),m.rows,y=>self.postMessage({type:'progress',y}));self.postMessage({type:'ready'})}
    else if(m.type==='finish'){const blob=encoder.finish();encoder=null;self.postMessage({type:'done',blob})}
  }catch(e){self.postMessage({type:'error',message:e.message||String(e)})}
};
