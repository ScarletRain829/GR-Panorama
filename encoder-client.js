'use strict';
class EncoderClient {
  static async create(w,h,format){
    const client=new EncoderClient();
    if(typeof Worker==='function'){
      try{client.worker=new Worker('encoder-worker.js');await client.request({type:'init',w,h,format},[],null,15000);return client}
      catch(e){client.close();console.warn('编码线程不可用，使用兼容模式',e.message)}
    }
    client.encoder=format==='tiff'?new StreamTIFF(w,h):new StreamJPEG(w,h);return client;
  }
  request(message,transfer=[],onRow,timeout=0){
    return new Promise((resolve,reject)=>{
      this.reject=reject;let timer;
      const end=(error,value)=>{clearTimeout(timer);this.reject=null;error?reject(error):resolve(value)};
      this.worker.onmessage=({data})=>{if(data.type==='progress'){if(onRow)onRow(data.y)}else if(data.type==='error')end(Error(data.message));else end(null,data.blob)};
      this.worker.onerror=e=>{e.preventDefault();end(Error(e.message||'编码线程异常退出'))};
      this.worker.onmessageerror=()=>end(Error('无法读取编码线程结果'));
      if(timeout)timer=setTimeout(()=>end(Error('编码线程启动超时')),timeout);
      this.worker.postMessage(message,transfer);
    });
  }
  async band(data,rows,onRow){return this.worker?this.request({type:'band',buffer:data.buffer,rows},[data.buffer],onRow):this.encoder.band(data,rows,onRow)}
  async finish(){return this.worker?this.request({type:'finish'}):this.encoder.finish()}
  close(){if(this.worker)this.worker.terminate();this.worker=null;if(this.reject){this.reject(Error('已取消拼接。'));this.reject=null}this.encoder=null}
}
