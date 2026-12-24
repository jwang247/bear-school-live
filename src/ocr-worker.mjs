import {createRecognizer} from './ocr.mjs'
let engine
self.onmessage=async({data})=>{
  try{
    if(data.type==='init'){
      const mod=await TesseractCore({wasmBinary:new Uint8Array(data.wasm),printErr:()=>{},print:()=>{}})
      engine=createRecognizer(mod,new Uint8Array(data.data))
      self.postMessage({type:'ready'})
    }else if(data.type==='scan'){
      const t=performance.now(),words=engine.recognize(data)
      self.postMessage({type:'result',words,ms:Math.round(performance.now()-t)})
    }
  }catch(err){self.postMessage({type:'error',message:String(err?.message||err).slice(0,120)})}
}
