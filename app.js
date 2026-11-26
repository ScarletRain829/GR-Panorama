'use strict';
const $=id=>document.getElementById(id), tick=()=>new Promise(r=>setTimeout(r,0));
let files=[],busy=false,importing=false,cancelled=false,resultURL=null,resultBlob=null,resultName='GR-panorama.jpg',focalMM=28,activeEncoder=null,wakeLock=null;
const linear=Float32Array.from({length:256},(_,i)=>{let c=i/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4});
const srgb=value=>{value=Math.max(0,Math.min(1,value));return 255*(value<=.0031308?value*12.92:1.055*value**(1/2.4)-.055)};
function check(){if(cancelled)throw Error('已取消拼接。')}
function status(s,p,error=false){$('status').textContent=s;$('status').className=error?'error':'';if(p!=null){$('progress').hidden=false;$('progress').value=p}}
function importStatus(s,error=false){$('importStatus').textContent=s;$('importStatus').className=error?'error':'muted'}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function context(c){const ctx=c.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'});if(!ctx)throw Error('浏览器无法分配图像内存，请关闭其他标签页后重试。');return ctx}
function releaseResult(){if(resultURL)URL.revokeObjectURL(resultURL);resultURL=null;resultBlob=null;$('download').removeAttribute('href');$('result').hidden=true;$('preview').width=$('preview').height=1}
function invalidate(){releaseResult();$('progress').hidden=true}
function imageFromURL(url){return new Promise((resolve,reject)=>{
  const im=new Image();im.decoding='async';
  const timeout=setTimeout(()=>done(Error('照片读取超时，请先将 iCloud 原片下载到本机再导入。')),60000);
  function done(error){clearTimeout(timeout);im.onload=im.onerror=null;if(error){im.removeAttribute('src');reject(error)}else resolve(im)}
  im.onload=()=>done();im.onerror=()=>done(Error('浏览器无法解码此文件；DNG/RAW 请先导出为 JPEG。'));im.src=url;
})}
async function openImage(f){return imageFromURL(f.url)}
async function load(f,limit){let im,c;try{
  im=await openImage(f);const W=im.naturalWidth,H=im.naturalHeight;if(!W||!H)throw Error('照片尺寸无效');
  const s=Math.min(1,limit/Math.max(W,H)),w=Math.max(1,Math.round(W*s)),h=Math.max(1,Math.round(H*s));
  c=canvas(w,h);const ctx=context(c);ctx.drawImage(im,0,0,w,h);return {w,h,W,H,data:ctx.getImageData(0,0,w,h).data};
}finally{if(c)c.width=c.height=1;if(im)im.removeAttribute('src')}}
function renderList(){
  $('photos').replaceChildren();
  files.forEach((f,i)=>{
    const card=document.createElement('div');card.className='photo';
    // Never bind full-size object URLs to every thumbnail at once.
    const img=document.createElement('img');if(f.thumb)img.src=f.thumb;img.alt=f.file.name;img.width=192;img.height=128;
    const name=document.createElement('span');name.className='name';name.textContent=(i+1)+' · '+f.file.name;
    const note=document.createElement('span');note.className='note'+(f.error?' error':'');note.textContent=f.error||(f.thumb?f.W+' × '+f.H+' px':'正在读取…');
    const controls=document.createElement('div');controls.className='controls';
    for(const [label,step,aria] of [['←',-1,'向前移动'],['→',1,'向后移动'],['×',0,'移除照片']]){
      const b=document.createElement('button');b.textContent=label;b.type='button';b.setAttribute('aria-label',aria+' '+f.file.name);
      b.disabled=busy||importing||(step<0&&i===0)||(step>0&&i===files.length-1);
      b.onclick=()=>{invalidate();if(step===0){URL.revokeObjectURL(f.url);files.splice(i,1)}else [files[i],files[i+step]]=[files[i+step],files[i]];renderList();showImportSummary()};controls.append(b);
    }
    card.append(img,name,note,controls);$('photos').append(card);
  });
  $('go').disabled=busy||importing||files.length<2||files.some(f=>!f.thumb||f.error);
  for(const id of ['files','clear','demo'])$(id).disabled=busy||importing;
  for(const id of ['projection','quality','crop','exposure','format','focal'])$(id).disabled=busy||importing;
  $('cancel').hidden=!busy;$('cancel').disabled=cancelled;
}
function showImportSummary(extra=''){const ok=files.filter(f=>f.thumb).length,failed=files.filter(f=>f.error).length;importStatus(files.length?`已选择 ${files.length} 张 · 成功读取 ${ok} 张${failed?' · '+failed+' 张失败，请移除后重试':''}${extra}`:'网页已就绪，可以选择照片。',!!failed)}
async function importFiles(incoming){
  if(busy||importing||!incoming.length)return;importing=true;invalidate();renderList();
  try{
    for(const file of incoming){
      const f={file,url:URL.createObjectURL(file)};files.push(f);renderList();importStatus(`正在读取 ${files.length}：${file.name}`);await tick();
      let c;try{
        if(/\.(dng|raw|arw|cr[23]|nef)$/i.test(file.name))throw Error('不支持 RAW，请先导出为 JPEG。');
        const a=await load(f,256);if(a.W<64||a.H<64)throw Error('照片尺寸太小，无法匹配。');
        c=canvas(a.w,a.h);context(c).putImageData(new ImageData(a.data,a.w,a.h),0,0);f.thumb=c.toDataURL('image/jpeg',.8);f.W=a.W;f.H=a.H;
      }catch(e){f.error=e.message||String(e)}finally{if(c)c.width=c.height=1}
      renderList();await tick();
    }
  }finally{importing=false;renderList();showImportSummary();status('请按拍摄顺序排列照片，然后开始拼接。')}
}
$('files').onchange=async function(){const selected=Array.from(this.files||[]);this.value='';try{await importFiles(selected)}catch(e){importStatus(e.message,true)}};
$('clear').onclick=()=>{files.forEach(f=>URL.revokeObjectURL(f.url));files=[];invalidate();renderList();showImportSummary();status('请选择至少两张照片。')};
$('cancel').onclick=()=>{cancelled=true;if(activeEncoder)activeEncoder.close();$('cancel').disabled=true;status('正在取消并释放内存…')};
for(const id of ['projection','quality','crop','exposure','format','focal'])$(id).onchange=invalidate;
$('demo').onclick=async()=>{
  if(busy||importing)return;importing=true;renderList();let incoming=[];
  try{for(const name of ['left.jpg','middle.jpg','right.jpg']){const response=await fetch('samples/'+name);if(!response.ok)throw Error('示例照片加载失败');incoming.push(new File([await response.blob()],name,{type:'image/jpeg'}))}}
  catch(e){importStatus(e.message,true)}finally{importing=false;renderList()}
  if(incoming.length){$('clear').click();$('projection').value='plane';await importFiles(incoming)}
};
// Tiny analysis image retained for overlap exposure and seam costs.
function tiny(src,max=384){const s=Math.min(1,max/Math.max(src.w,src.h)),w=Math.round(src.w*s),h=Math.round(src.h*s),g=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(Math.min(src.h-1,Math.round(y*src.h/h))*src.w+Math.min(src.w-1,Math.round(x*src.w/w)))*4;g[y*w+x]=.2126*linear[src.data[i]]+.7152*linear[src.data[i+1]]+.0722*linear[src.data[i+2]]}
  return {w,h,g};
}
function luminance(a,u,v,mode){[u,v]=projectBack(u,v,a.w,a.h,mode);if(!(u>=0&&v>=0&&u<=a.w-1&&v<=a.h-1))return null;const t=a.tiny,x=u*(t.w-1)/(a.w-1),y=v*(t.h-1)/(a.h-1),ix=Math.min(t.w-2,Math.floor(x)),iy=Math.min(t.h-2,Math.floor(y)),fx=x-ix,fy=y-iy,i=iy*t.w+ix;return (1-fy)*((1-fx)*t.g[i]+fx*t.g[i+1])+fy*((1-fx)*t.g[i+t.w]+fx*t.g[i+t.w+1])}
function exposureRatio(a,b,H,mode){const ratios=[];
  for(let y=16;y<b.h-16;y+=16)for(let x=16;x<b.w-16;x+=16){const [u,v]=point(H,x,y),la=luminance(a,u,v,mode),lb=luminance(b,x,y,mode);if(la>.015&&lb>.015&&la<.85&&lb<.85)ratios.push(Math.log(la/lb))}
  ratios.sort((a,b)=>a-b);return ratios.length>=20?Math.max(.25,Math.min(4,Math.exp(ratios[Math.floor(ratios.length/2)]))):1;
}
async function stitch(){
  const mode=$('projection').value,cap=Number($('quality').value)*1e6||Infinity,autoCrop=$('crop').checked,exposure=$('exposure').checked;
  focalMM=Number($('focal').value);seed=7919;const info=[],links=[],anchor=Math.floor(files.length/2),T=[],gains=[],counts=[];
  for(let i=0;i<files.length;i++){
    check();status(`分析照片 ${i+1} / ${files.length}`,.02+.23*i/files.length);await tick();
    let src=await load(files[i],1300);const gray=grayImage(src,mode),pts=features(gray);
    if(pts.length<15)throw Error(`第 ${i+1} 张照片特征不足，请使用纹理更丰富的重叠照片。`);
    info.push({w:src.w,h:src.h,W:src.W,H:src.H,pts,tiny:tiny(src)});src=null;
  }
  for(let i=0;i<info.length-1;i++){
    check();status(`自动对齐 ${i+1} / ${i+2}`,.25+.17*i/(info.length-1));await tick();
    try{links[i]=await align(info[i],info[i+1],mode);links[i].gain=exposureRatio(info[i],info[i+1],links[i].H,mode);counts.push(links[i].count)}
    catch(e){if(cancelled)throw e;throw Error(`第 ${i+1} / ${i+2} 张无法拼接：${e.message}。请检查顺序、重叠区域或投影方式。`)}
  }
  T[anchor]=I;gains[anchor]=1;
  for(let i=anchor+1;i<info.length;i++){T[i]=mul(T[i-1],links[i-1].H);gains[i]=Math.max(.2,Math.min(5,gains[i-1]*links[i-1].gain))}
  for(let i=anchor-1;i>=0;i--){T[i]=mul(T[i+1],inv(links[i].H));gains[i]=Math.max(.2,Math.min(5,gains[i+1]/links[i].gain))}
  // Reject transformations crossing the projective horizon; never clamp valid output dimensions.
  for(let i=0;i<info.length;i++){const a=info[i],zs=[[0,0],[a.w,0],[a.w,a.h],[0,a.h]].map(([x,y])=>T[i][6]*x+T[i][7]*y+T[i][8]);if(zs.some(z=>!Number.isFinite(z)||Math.abs(z)<1e-6)||zs.some(z=>Math.sign(z)!==Math.sign(zs[0])))throw Error('变换跨过投影边界，请改用柱面投影或减少拍摄角度。')}
  const all=info.flatMap((a,i)=>corners(a.w,a.h,mode).map(p=>point(T[i],...p))),minX=Math.floor(Math.min(...all.map(p=>p[0]))),minY=Math.floor(Math.min(...all.map(p=>p[1]))),maxX=Math.ceil(Math.max(...all.map(p=>p[0])))+1,maxY=Math.ceil(Math.max(...all.map(p=>p[1])))+1,bw=maxX-minX,bh=maxY-minY;
  if(!Number.isFinite(bw*bh)||bw<1||bh<1)throw Error('拼接范围无效，请检查照片顺序。');
  info.forEach(a=>{a.pts=null});links.length=0;
  const result=await renderMax(info,T,gains,mode,autoCrop,exposure,minX,minY,bw,bh,cap);check();
  resultBlob=result.blob;resultName='GR-panorama.'+(result.format==='tiff'?'tif':'jpg');resultURL=URL.createObjectURL(resultBlob);
  $('download').href=resultURL;$('download').download=resultName;$('download').textContent='保存 '+(result.format==='tiff'?'BigTIFF':'JPEG');
  $('stats').textContent=`${result.w} × ${result.h} px · ${(result.w*result.h/1e6).toFixed(1)} MP · ${(resultBlob.size/1e6).toFixed(1)} MB · 相邻匹配 ${counts.join(' / ')} 组内点`;
  $('result').hidden=false;$('share').hidden=true;
  try{$('share').hidden=!(navigator.canShare&&navigator.canShare({files:[new File([resultBlob],resultName,{type:resultBlob.type})]}))}catch{}
  status(result.format==='tiff'?'已完成原分辨率 BigTIFF；请存储到文件，使用支持 BigTIFF 的桌面软件打开。':'拼接完成。',1);
}
$('share').onclick=async()=>{if(!resultBlob)return;try{await navigator.share({files:[new File([resultBlob],resultName,{type:resultBlob.type})]})}catch(e){if(e.name!=='AbortError')status('分享失败，请使用保存按钮存储到文件。',null,true)}};
$('go').onclick=async()=>{
  if(busy||importing||files.length<2||files.some(f=>f.error||!f.thumb))return;
  busy=true;cancelled=false;releaseResult();renderList();const started=performance.now();let message,error=false;
  try{
    try{if(navigator.wakeLock)wakeLock=await navigator.wakeLock.request('screen')}catch{}
    await stitch();message=$('status').textContent+` 用时 ${((performance.now()-started)/1000).toFixed(1)} 秒。`;
    $('result').scrollIntoView({behavior:'smooth',block:'start'});
  }catch(e){message=e.message||String(e);error=!cancelled;if(!cancelled)console.error(e)}
  finally{if(activeEncoder)activeEncoder.close();activeEncoder=null;if(wakeLock){try{await wakeLock.release()}catch{}wakeLock=null}busy=false;renderList();$('progress').hidden=error||cancelled;status(message,null,error)}
};
document.addEventListener('visibilitychange',()=>{if(busy&&document.hidden)status('页面已进入后台，iOS 可能暂停处理；请返回此页继续。')});
showImportSummary();renderList();
