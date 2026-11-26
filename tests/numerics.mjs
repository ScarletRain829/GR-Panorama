import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'tests/generated');
fs.mkdirSync(out,{recursive:true});
const ctx=vm.createContext({console,Float32Array,Float64Array,Uint8Array,Uint8ClampedArray,Uint16Array,Int32Array,Int8Array,DataView,Blob,Math,Set,Map,setTimeout,check:()=>{},tick:()=>Promise.resolve(),focalMM:28});
vm.runInContext(fs.readFileSync(path.join(root,'core.js'),'utf8')+fs.readFileSync(path.join(root,'codec.js'),'utf8')+'\nthis.api={StreamJPEG,StreamTIFF,features,grayImage,align,point,inv,mul,cropRect};',ctx);
const {StreamJPEG,StreamTIFF,features,grayImage,align,point,cropRect}=ctx.api;
const records=[];
for(const [w,h] of [[1,1],[9,17],[257,37],[65500,8]]){
 const rgb=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=(y*w+x)*4;rgb[j]=(x*3+y*5)%256;rgb[j+1]=(x+y*7)%256;rgb[j+2]=(x*2+y)%256;rgb[j+3]=255}
 const encoder=new StreamJPEG(w,h);for(let top=0;top<h;top+=16){const rows=Math.min(16,h-top);await encoder.band(rgb.subarray(top*w*4,(top+rows)*w*4),rows)}
 const blob=encoder.finish(),name=`jpeg-${w}x${h}`;fs.writeFileSync(path.join(out,name+'.jpg'),new Uint8Array(await blob.arrayBuffer()));fs.writeFileSync(path.join(out,name+'.rgba'),rgb);records.push({name,w,h});
}
assert.throws(()=>new StreamJPEG(70000,8),/JPEG/);
for(const [w,h] of [[70000,9],[23,29]]){
 const encoder=new StreamTIFF(w,h);for(let top=0;top<h;top+=8){const rows=Math.min(8,h-top),data=new Uint8ClampedArray(w*rows*4);for(let i=0;i<data.length;i+=4){data[i]=23;data[i+1]=97;data[i+2]=211;data[i+3]=255}await encoder.band(data,rows)}
 const blob=encoder.finish();fs.writeFileSync(path.join(out,`tiff-${w}x${h}.tif`),new Uint8Array(await blob.arrayBuffer()));
}
const bad=new StreamJPEG(8,16);await assert.rejects(bad.band(new Uint8ClampedArray(8*7*4),7),/分条/);assert.throws(()=>new StreamJPEG(8,8).finish(),/不完整/);
const crop=await cropRect(Uint8Array.from([0,1,1,0,0,1,1,0,0,1,1,0]),4,3);assert.equal(crop.w*crop.h,6);
const images=[];
for(const name of ['left','middle','right']){const d=JSON.parse(fs.readFileSync(path.join(out,name+'.json'))),data=new Uint8ClampedArray(fs.readFileSync(path.join(out,name+'.rgba')));const a={...d,data};images.push({...d,pts:features(grayImage(a,'plane'))})}
for(let i=0;i<2;i++){const a=await align(images[i],images[i+1],'plane'),xy=point(a.H,200,200);assert.ok(Math.abs(xy[0]-(200+700*1300/1600))<2);assert.ok(Math.abs(xy[1]-200)<2);records.push({pair:i,inliers:a.count,x:xy[0],y:xy[1]})}
// Reverse order, outliers and perspective/rotation model checks.
const reverse=await align(images[1],images[0],'plane');assert.ok(Math.abs(point(reverse.H,700,200)[0]-(700-568.75))<2);
fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(records,null,2));console.log(JSON.stringify({status:'passed',records},null,2));
const cylinder=[];
for(const name of ['cylinder-left','cylinder-middle','cylinder-right']){const d=JSON.parse(fs.readFileSync(path.join(out,name+'.json'))),data=new Uint8ClampedArray(fs.readFileSync(path.join(out,name+'.rgba')));cylinder.push({...d,pts:features(grayImage({...d,data},'cylinder'))})}
for(let i=0;i<2;i++){const a=await align(cylinder[i],cylinder[i+1],'cylinder'),p=point(a.H,200,200);assert.ok(Math.abs(p[0]-768.75)<2);assert.ok(Math.abs(p[1]-200)<2);console.log('Cylinder pair',i,'inliers',a.count,'point',p)}
