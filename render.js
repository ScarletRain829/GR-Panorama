'use strict';
// Find a low-cost path through each adjacent overlap at analysis resolution.
// For parallax/moving subjects this reduces, but cannot guarantee removal of, ghosts.
async function buildSeams(info,T,gains,mode,exposure){
  const seams=[];
  for(let i=0;i<info.length-1;i++){
    check();status(`寻找接缝 ${i+1} / ${info.length-1}`,.43);
    const a=info[i],b=info[i+1],ma=mapping(a,T[i],mode),mb=mapping(b,T[i+1],mode),ca=point(T[i],a.w/2,a.h/2),cb=point(T[i+1],b.w/2,b.h/2),vertical=Math.abs(cb[0]-ca[0])>=Math.abs(cb[1]-ca[1]);
    const box=(im,M)=>{const ps=corners(im.w,im.h,mode).map(q=>point(M,...q));return [Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))]};
    const ba=box(a,T[i]),bb=box(b,T[i+1]),x0=Math.ceil(Math.max(ba[0],bb[0])),y0=Math.ceil(Math.max(ba[1],bb[1])),x1=Math.floor(Math.min(ba[2],bb[2])),y1=Math.floor(Math.min(ba[3],bb[3]));
    if(x1-x0<8||y1-y0<8){seams.push(null);continue}
    const step=Math.max(3,Math.max(x1-x0,y1-y0)/500),cols=Math.max(2,Math.ceil((vertical?x1-x0:y1-y0)/step)),rows=Math.max(2,Math.ceil((vertical?y1-y0:x1-x0)/step));
    const back=new Int8Array(cols*rows),valid=new Uint8Array(rows);let previous=new Float64Array(cols),current=new Float64Array(cols);
    for(let r=0;r<rows;r++){
      for(let c=0;c<cols;c++){
        const x=x0+(vertical?c:r)*step,y=y0+(vertical?r:c)*step;
        const [ax,ay]=point(ma.B,x,y),[bx,by]=point(mb.B,x,y),la=luminance(a,ax,ay,mode),lb=luminance(b,bx,by,mode);
        let cost=1e5;
        if(la!==null&&lb!==null){valid[r]=1;const aa=la*(exposure?gains[i]:1),bb=lb*(exposure?gains[i+1]:1);cost=Math.abs(aa-bb)+.003*Math.abs(c-cols/2)/cols}
        let best=previous[c],delta=0;
        for(let d=-2;d<=2;d++){const k=c+d;if(k>=0&&k<cols&&previous[k]+Math.abs(d)*.0005<best){best=previous[k]+Math.abs(d)*.0005;delta=d}}
        current[c]=cost+(r?best:0);back[r*cols+c]=delta;
      }
      [previous,current]=[current,previous];if(r%32===0){await tick();check()}
    }
    let c=0;for(let j=1;j<cols;j++)if(previous[j]<previous[c])c=j;
    const path=new Float32Array(rows);for(let r=rows-1;r>=0;r--){path[r]=(vertical?x0:y0)+c*step;c+=back[r*cols+c]}
    seams.push({i,ma,mb,vertical,x0,y0,step,path,valid,sign:Math.sign(vertical?cb[0]-ca[0]:cb[1]-ca[1])||1});
  }
  return seams;
}
function seamWeight(seam,index,x,y){
  if(!seam||!covered(seam.ma,x,y)||!covered(seam.mb,x,y))return 1;
  const r=Math.round(((seam.vertical?y:x)-(seam.vertical?seam.y0:seam.x0))/seam.step);
  if(r<0||r>=seam.path.length||!seam.valid[r])return 1;
  const distance=((seam.vertical?x:y)-seam.path[r])*seam.sign;
  let t=Math.max(0,Math.min(1,.5+distance/24));t=t*t*(3-2*t);
  // Small positive floor avoids holes with three-way overlaps.
  return Math.max(.0001,index===seam.i?1-t:t);
}
async function renderMax(info,T,gains,mode,autoCrop,exposure,minX,minY,bw,bh,cap){
  const seams=await buildSeams(info,T,gains,mode,exposure);
  status('计算有效输出范围…',.45);
  const cr=autoCrop?await geometricCrop(info,T,mode,minX,minY,bw,bh):{x:0,y:0,w:bw,h:bh},anchor=Math.floor(info.length/2);
  // No pixel/edge clamp: only an explicitly selected MP budget may reduce density.
  const native=Math.max(info[anchor].W,info[anchor].H)/Math.max(info[anchor].w,info[anchor].h),scale=Math.min(native,Math.sqrt(cap/(cr.w*cr.h)));
  const w=Math.max(1,Math.floor(cr.w*scale)),h=Math.max(1,Math.floor(cr.h*scale));
  if(!Number.isSafeInteger(w*h*4))throw Error('输出尺寸无法安全计算，请检查图像匹配。');
  const selected=$('format').value,format=selected==='auto'?(w>65500||h>65500?'tiff':'jpeg'):selected;
  if(format==='jpeg'&&(w>65500||h>65500))throw Error('原分辨率超出 JPEG 单边 65,500 px，请选择自动格式或 BigTIFF；没有自动缩图。');
  const outT=[scale,0,-(minX+cr.x)*scale,0,scale,-(minY+cr.y)*scale,0,0,1],maps=info.map((a,i)=>{
    const M=mul(outT,T[i]),p=corners(a.w,a.h,mode).map(q=>point(M,...q));
    return {...mapping(a,M,mode),x0:Math.max(0,Math.floor(Math.min(...p.map(q=>q[0])))-2),x1:Math.min(w,Math.ceil(Math.max(...p.map(q=>q[0])))+2),y0:Math.max(0,Math.floor(Math.min(...p.map(q=>q[1])))-2),y1:Math.min(h,Math.ceil(Math.max(...p.map(q=>q[1])))+2)};
  });
  const ps=Math.min(1,1600/w,1000/h),pw=Math.max(1,Math.round(w*ps)),ph=Math.max(1,Math.round(h*ps)),preview=new ImageData(pw,ph);let py=0;
  // ~20 MB working strip + 32 short source tiles; source decode and output Blob are additional.
  const bandH=Math.max(8,Math.min(256,Math.floor(1000000/w/8)*8)),title=`${w} × ${h} px · ${(w*h/1e6).toFixed(1)} MP · ${format==='tiff'?'BigTIFF':'JPEG'}`;
  activeEncoder=await EncoderClient.create(w,h,format);check();
  for(let top=0;top<h;top+=bandH){
    check();const rows=Math.min(bandH,h-top),data=new Uint8ClampedArray(w*rows*4),sum=new Float32Array(w*rows*4);
    for(let i=0;i<maps.length;i++){
      const m=maps[i],y0=Math.max(top,m.y0),y1=Math.min(top+rows,m.y1);if(y0>=y1||m.x0>=m.x1)continue;
      status(title+`\n分条融合 ${Math.floor(top/bandH)+1} / ${Math.ceil(h/bandH)} · 照片 ${i+1} / ${maps.length}`,.47+.49*(top+rows*.65*i/maps.length)/h);
      await tick();check();let im=await openImage(files[i]),src;
      try{
        src=new SourceTiles(im);const {B,cx,cy,f,a,x0,x1}=m,rx=(src.w-1)/(a.w-1),ry=(src.h-1)/(a.h-1),gain=exposure?gains[i]:1,feather=Math.max(10,Math.min(a.w,a.h)*.08);
        for(let y=y0;y<y1;y++){
          const n0=B[1]*y+B[2],n1=B[4]*y+B[5],n2=B[7]*y+B[8],offset=(y-top)*w,globalY=y/scale+minY+cr.y;
          for(let x=x0;x<x1;x++){
            const z=B[6]*x+n2;let u=(B[0]*x+n0)/z,v=(B[3]*x+n1)/z;
            if(mode==='cylinder'){const t=(u-cx)/f;u=cx+f*Math.tan(t);v=cy+(v-cy)/Math.cos(t)}
            if(!(u>=0&&v>=0&&u<=a.w-1&&v<=a.h-1))continue;
            const sx=Math.min(src.w-1.001,u*rx),sy=Math.min(src.h-1.001,v*ry),ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,tile=src.tile(ix,iy),sd=tile.data,str=tile.w*4,j=((iy-tile.y)*tile.w+ix-tile.x)*4;
            const aa=(1-fy)*(1-fx),ab=(1-fy)*fx,ac=fy*(1-fx),ad=fy*fx,alpha=(aa*sd[j+3]+ab*sd[j+7]+ac*sd[j+str+3]+ad*sd[j+str+7])/255;if(alpha<.01)continue;
            const globalX=x/scale+minX+cr.x,ww=alpha*Math.max(.001,Math.min(1,Math.min(u,v,a.w-1-u,a.h-1-v)/feather))*seamWeight(seams[i-1],i,globalX,globalY)*seamWeight(seams[i],i,globalX,globalY),dest=(offset+x)*4;
            for(let c=0;c<3;c++)sum[dest+c]+=(aa*linear[sd[j+c]]+ab*linear[sd[j+c+4]]+ac*linear[sd[j+c+str]]+ad*linear[sd[j+c+str+4]])*gain*ww;
            sum[dest+3]+=ww;
          }
          if((y-y0)%16===0){await tick();check()}
        }
      }finally{if(src)src.close();else im.removeAttribute('src');im=null}
    }
    for(let y=0;y<rows;y++){
      for(let x=0;x<w;x++){const i=(y*w+x)*4,ww=sum[i+3];if(ww)for(let c=0;c<3;c++)data[i+c]=srgb(sum[i+c]/ww);data[i+3]=255}
      if(y%32===0){await tick();check()}
    }
    while(py<ph&&Math.floor(py*h/ph)<top+rows){const y=Math.floor(py*h/ph)-top;for(let x=0;x<pw;x++){const a=(y*w+Math.floor(x*w/pw))*4,b=(py*pw+x)*4;preview.data[b]=data[a];preview.data[b+1]=data[a+1];preview.data[b+2]=data[a+2];preview.data[b+3]=255}py++}
    await activeEncoder.band(data,rows,y=>status(title+`\n编码 ${Math.floor(100*(top+y)/h)}%`,.47+.49*(top+rows*.65+y*.35)/h));
  }
  const blob=await activeEncoder.finish();activeEncoder.close();activeEncoder=null;
  const c=$('preview');c.width=pw;c.height=ph;context(c).putImageData(preview,0,0);return {blob,w,h,format};
}
