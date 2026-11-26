// Conservative crop from a small geometric coverage mask, then render only the crop.
function mapping(a,M,mode){return {B:inv(M),cx:(a.w-1)/2,cy:(a.h-1)/2,f:focal(a.w,a.h),a,mode}}
function covered(m,x,y){let {B,cx,cy,f,a,mode}=m,z=B[6]*x+B[7]*y+B[8],u=(B[0]*x+B[1]*y+B[2])/z,v=(B[3]*x+B[4]*y+B[5])/z;if(mode==='cylinder'){let t=(u-cx)/f;u=cx+f*Math.tan(t);v=cy+(v-cy)/Math.cos(t)}return u>=0&&v>=0&&u<=a.w-1&&v<=a.h-1}
async function geometricCrop(info,T,mode,minX,minY,bw,bh){let s=Math.min(1,Math.sqrt(1800000/(bw*bh))),w=Math.ceil(bw*s),h=Math.ceil(bh*s),mask=new Uint8Array(w*h),M=[s,0,-minX*s,0,s,-minY*s,0,0,1],maps=info.map((a,i)=>mapping(a,mul(M,T[i]),mode));for(let y=0;y<h;y++){for(let x=0;x<w;x++){for(let m of maps)if(covered(m,x,y)){mask[y*w+x]=1;break}}if(y%64===0){await tick();check()}}let r=await cropRect(mask,w,h);if(r.w<=4||r.h<=4)throw Error('没有足够的有效裁剪区域');return {x:(r.x+2)/s,y:(r.y+2)/s,w:(r.w-4)/s,h:(r.h-4)/s}}
// Short horizontal source tiles keep several entire scanlines within a ~16 MiB cache.
// A four-square-tile cache thrashes on sources wider than 4096 pixels.
class SourceTiles {
 constructor(im){this.im=im;this.w=im.naturalWidth;this.h=im.naturalHeight;this.cache=new Map();this.c=canvas(1,1);this.ctx=context(this.c);this.last=null;}
 tile(ix,iy){
  const tx=Math.floor(ix/1024),ty=Math.floor(iy/128),key=ty+':'+tx;
  if(this.last&&this.last.key===key)return this.last;
  let v=this.cache.get(key);
  if(v){this.cache.delete(key);this.cache.set(key,v)}
  else{
   const x=tx*1024,y=ty*128,w=Math.min(1025,this.w-x),h=Math.min(129,this.h-y);
   if(this.cache.size>=32)this.cache.delete(this.cache.keys().next().value);
   this.c.width=w;this.c.height=h;this.ctx.drawImage(this.im,x,y,w,h,0,0,w,h);
   v={key,x,y,w,h,data:this.ctx.getImageData(0,0,w,h).data};this.cache.set(key,v);
  }
  this.last=v;return v;
 }
 close(){this.cache.clear();this.last=null;this.c.width=this.c.height=1;this.im.removeAttribute('src');this.im=null;}
}
