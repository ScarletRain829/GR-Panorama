// Incremental baseline JPEG encoder: standard 95-quality quantisation, 4:4:4,
// AAN separable DCT, canonical Huffman tables. No full-size canvas or RGBA buffer.
const JPEG_HEADER=[255,216,255,224,0,16,74,70,73,70,0,1,1,0,0,1,0,1,0,0,255,219,0,67,0,2,1,1,1,1,1,2,1,1,1,2,2,2,2,2,4,3,2,2,2,2,5,4,4,3,4,6,5,6,6,6,5,6,6,6,7,9,8,6,7,9,7,6,6,8,11,8,9,10,10,10,10,10,6,8,11,12,11,10,12,9,10,10,10,255,219,0,67,1,2,2,2,2,2,2,5,3,3,5,10,7,6,7,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,10,255,192,0,17,8,0,8,0,8,3,1,17,0,2,17,1,3,17,1,255,196,0,31,0,0,1,5,1,1,1,1,1,1,0,0,0,0,0,0,0,0,1,2,3,4,5,6,7,8,9,10,11,255,196,0,181,16,0,2,1,3,3,2,4,3,5,5,4,4,0,0,1,125,1,2,3,0,4,17,5,18,33,49,65,6,19,81,97,7,34,113,20,50,129,145,161,8,35,66,177,193,21,82,209,240,36,51,98,114,130,9,10,22,23,24,25,26,37,38,39,40,41,42,52,53,54,55,56,57,58,67,68,69,70,71,72,73,74,83,84,85,86,87,88,89,90,99,100,101,102,103,104,105,106,115,116,117,118,119,120,121,122,131,132,133,134,135,136,137,138,146,147,148,149,150,151,152,153,154,162,163,164,165,166,167,168,169,170,178,179,180,181,182,183,184,185,186,194,195,196,197,198,199,200,201,202,210,211,212,213,214,215,216,217,218,225,226,227,228,229,230,231,232,233,234,241,242,243,244,245,246,247,248,249,250,255,196,0,31,1,0,3,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,1,2,3,4,5,6,7,8,9,10,11,255,196,0,181,17,0,2,1,2,4,4,3,4,7,5,4,4,0,1,2,119,0,1,2,3,17,4,5,33,49,6,18,65,81,7,97,113,19,34,50,129,8,20,66,145,161,177,193,9,35,51,82,240,21,98,114,209,10,22,36,52,225,37,241,23,24,25,26,38,39,40,41,42,53,54,55,56,57,58,67,68,69,70,71,72,73,74,83,84,85,86,87,88,89,90,99,100,101,102,103,104,105,106,115,116,117,118,119,120,121,122,130,131,132,133,134,135,136,137,138,146,147,148,149,150,151,152,153,154,162,163,164,165,166,167,168,169,170,178,179,180,181,182,183,184,185,186,194,195,196,197,198,199,200,201,202,210,211,212,213,214,215,216,217,218,226,227,228,229,230,231,232,233,234,242,243,244,245,246,247,248,249,250,255,218,0,12,3,1,0,2,17,3,17,0,63,0];
const ZZ=[0,1,8,16,9,2,3,10,17,24,32,25,18,11,4,5,12,19,26,33,40,48,41,34,27,20,13,6,7,14,21,28,35,42,49,56,57,50,43,36,29,22,15,23,30,37,44,51,58,59,52,45,38,31,39,46,53,60,61,54,47,55,62,63];
const AAN=[1,1.387039845,1.306562965,1.175875602,1,.785694958,.541196100,.275899379];
function dct1(a,o,s){let t0=a[o]+a[o+7*s],t7=a[o]-a[o+7*s],t1=a[o+s]+a[o+6*s],t6=a[o+s]-a[o+6*s],t2=a[o+2*s]+a[o+5*s],t5=a[o+2*s]-a[o+5*s],t3=a[o+3*s]+a[o+4*s],t4=a[o+3*s]-a[o+4*s];let t10=t0+t3,t13=t0-t3,t11=t1+t2,t12=t1-t2;a[o]=t10+t11;a[o+4*s]=t10-t11;let z1=(t12+t13)*.707106781;a[o+2*s]=t13+z1;a[o+6*s]=t13-z1;t10=t4+t5;t11=t5+t6;t12=t6+t7;let z5=(t10-t12)*.382683433,z2=.541196100*t10+z5,z4=1.306562965*t12+z5,z3=t11*.707106781,z11=t7+z3,z13=t7-z3;a[o+5*s]=z13+z2;a[o+3*s]=z13-z2;a[o+s]=z11+z4;a[o+7*s]=z11-z4;}
class StreamJPEG{
 constructor(w,h){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>65500||h>65500)throw Error('JPEG 单边超过 65,500 px，请使用 TIFF；不会自动缩小原图。');this.rowsWritten=0;this.w=w;this.h=h;this.parts=[];this.buf=new Uint8Array(1<<20);this.pos=0;this.bits=0;this.nbits=0;this.dc=[0,0,0];this.q=[];this.ht=[];this.blocks=[new Float64Array(64),new Float64Array(64),new Float64Array(64)];let hdr=Uint8Array.from(JPEG_HEADER);for(let i=2;i<hdr.length;){let m=hdr[i+1],len=hdr[i+2]*256+hdr[i+3],j=i+4,end=i+2+len;if(m===0xdb){while(j<end){let id=hdr[j++],q=new Float64Array(64);for(let k=0;k<64;k++){let z=ZZ[k];q[z]=1/(8*AAN[z>>3]*AAN[z&7]*hdr[j++])}this.q[id]=q}}else if(m===0xc4){while(j<end){let id=hdr[j++],counts=hdr.slice(j,j+16);j+=16;let codes=new Uint16Array(256),sizes=new Uint8Array(256),code=0;for(let l=1;l<=16;l++){for(let k=0;k<counts[l-1];k++){let v=hdr[j++];codes[v]=code++;sizes[v]=l}code<<=1}this.ht[id]={codes,sizes}}}else if(m===0xc0){hdr[j+1]=h>>8;hdr[j+2]=h&255;hdr[j+3]=w>>8;hdr[j+4]=w&255}i=end}this.parts.push(hdr);}
 byte(v){this.buf[this.pos++]=v;if(this.pos===this.buf.length){this.parts.push(new Blob([this.buf]));this.buf=new Uint8Array(1<<20);this.pos=0}}
 put(v,n){this.bits=(this.bits<<n)|v;this.nbits+=n;while(this.nbits>=8){this.nbits-=8;let x=(this.bits>>>this.nbits)&255;this.byte(x);if(x===255)this.byte(0)}this.bits&=(1<<this.nbits)-1}
 huff(id,v){let t=this.ht[id],n=t.sizes[v];if(!n)throw Error('JPEG Huffman 编码错误');this.put(t.codes[v],n)}
 amp(v,n){if(n)this.put(v<0?v+(1<<n)-1:v,n)}
 block(a,c){let q=this.q[c?1:0],id=c?1:0;for(let i=0;i<8;i++)dct1(a,i*8,1);for(let i=0;i<8;i++)dct1(a,i,8);let dc=Math.max(-1024,Math.min(1023,Math.round(a[0]*q[0]))),diff=dc-this.dc[c],n=32-Math.clz32(Math.abs(diff));this.dc[c]=dc;this.huff(id,n);this.amp(diff,n);let run=0;for(let i=1;i<64;i++){let j=ZZ[i],v=Math.max(-1023,Math.min(1023,Math.round(a[j]*q[j])));if(!v){run++;continue}while(run>=16){this.huff(16+id,240);run-=16}n=32-Math.clz32(Math.abs(v));this.huff(16+id,(run<<4)|n);this.amp(v,n);run=0}if(run)this.huff(16+id,0)}
 async band(data,rows,onRow=()=>{}){if(this.rowsWritten+rows>this.h||data.length!==this.w*rows*4||(this.rowsWritten+rows<this.h&&rows%8))throw Error('JPEG 分条尺寸错误');this.rowsWritten+=rows;let w=this.w,[Y,U,V]=this.blocks;for(let y=0;y<rows;y+=8){for(let x=0;x<w;x+=8){for(let j=0;j<8;j++){let yy=Math.min(rows-1,y+j)*w;for(let i=0;i<8;i++){let p=(yy+Math.min(w-1,x+i))*4,k=j*8+i,r=data[p],g=data[p+1],b=data[p+2];Y[k]=.299*r+.587*g+.114*b-128;U[k]=-.168736*r-.331264*g+.5*b;V[k]=.5*r-.418688*g-.081312*b}}this.block(Y,0);this.block(U,1);this.block(V,2)}if(y%32===0){onRow(y);await tick();check()}}}
 finish(){if(this.rowsWritten!==this.h)throw Error('JPEG 数据不完整');if(this.nbits)this.put((1<<(8-this.nbits))-1,8-this.nbits);this.byte(255);this.byte(217);this.parts.push(this.buf.slice(0,this.pos));const blob=new Blob(this.parts,{type:'image/jpeg'});this.parts=[];this.buf=null;return blob}
}

// BigTIFF avoids JPEG's 16-bit dimensions and classic TIFF's 4 GB offsets.
// Uncompressed RGB strips: bounded working memory, but final Blob still needs storage.
class StreamTIFF {
  constructor(w,h) {
    if(!Number.isSafeInteger(w*h*3)||w<1||h<1||w>4294967295||h>4294967295) throw Error('输出尺寸无法由 TIFF 安全表示。');
    this.w=w;this.h=h;this.parts=[];this.counts=[];this.rows=0;this.rowsPerStrip=0;
  }
  async band(data,rows,onRow=()=>{}) {
    if(this.rows+rows>this.h||data.length!==this.w*rows*4)throw Error('TIFF 分条尺寸错误');
    if(!this.rowsPerStrip)this.rowsPerStrip=rows;
    if(rows!==this.rowsPerStrip&&this.rows+rows!==this.h)throw Error('TIFF 分条高度错误');
    const rgb=new Uint8Array(this.w*rows*3);
    for(let y=0;y<rows;y++){
      for(let x=0;x<this.w;x++){const i=y*this.w+x;rgb[i*3]=data[i*4];rgb[i*3+1]=data[i*4+1];rgb[i*3+2]=data[i*4+2]}
      if(y%32===0){onRow(y);await tick();check()}
    }
    this.parts.push(new Blob([rgb]));this.counts.push(rgb.length);this.rows+=rows;
  }
  finish(){
    if(this.rows!==this.h)throw Error('TIFF 数据不完整');
    const n=this.parts.length, tags=11, arrays=16+8+tags*20+8;
    const start=arrays+(n>1?n*16:0), header=new Uint8Array(start),d=new DataView(header.buffer);
    const u64=(offset,v)=>d.setBigUint64(offset,BigInt(v),true);
    header[0]=header[1]=73;d.setUint16(2,43,true);d.setUint16(4,8,true);u64(8,16);u64(16,tags);
    let pos=24;
    const tag=(id,type,count,value)=>{d.setUint16(pos,id,true);d.setUint16(pos+2,type,true);u64(pos+4,count);if(type===3&&count===1)d.setUint16(pos+12,value,true);else if(type===4)d.setUint32(pos+12,value,true);else u64(pos+12,value);pos+=20};
    tag(256,4,1,this.w);tag(257,4,1,this.h);
    tag(258,3,3,8n|(8n<<16n)|(8n<<32n));tag(259,3,1,1);tag(262,3,1,2);
    tag(273,16,n,n===1?start:arrays);tag(274,3,1,1);tag(277,3,1,3);
    tag(278,4,1,this.rowsPerStrip);tag(279,16,n,n===1?this.counts[0]:arrays+n*8);tag(284,3,1,1);
    let offset=start;const parts=[header];
    for(let i=0;i<n;i++){
      if(n>1){u64(arrays+i*8,offset);u64(arrays+n*8+i*8,this.counts[i])}
      parts.push(this.parts[i]);offset+=this.counts[i];
      const pad=(8-offset%8)%8;if(pad){parts.push(new Uint8Array(pad));offset+=pad}
    }
    const result=new Blob(parts,{type:'image/tiff'});this.parts=[];return result;
  }
}
