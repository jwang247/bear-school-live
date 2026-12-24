import fs from 'node:fs'
import path from 'node:path'
import {gunzipSync} from 'node:zlib'
export const ocrDir=path.resolve(fs.existsSync('node_modules/tesseract.js-core')?'node_modules':'../ocr/node_modules')
// Keep the CJK character table, config, shape information and neural recognizer.
// Omit the unused legacy classifier from the redistributable local model.
export function languageData(){
  const src=gunzipSync(fs.readFileSync(path.join(ocrDir,'@tesseract.js-data/chi_sim/4.0.0/chi_sim.traineddata.gz')))
  const count=src.readUInt32LE(0)
  if(count!==24)throw Error('Expected tessdata version 4 with 24 components')
  const off=Array.from({length:count},(_,i)=>Number(src.readBigInt64LE(4+i*8)))
  const header=Buffer.from(src.subarray(0,4+8*count)),pieces=[header]
  let start=header.length
  for(let i=0;i<count;i++){
    if(off[i]===-1||i>=3&&i<17){header.writeBigInt64LE(-1n,4+i*8);continue}
    const end=off.slice(i+1).find(n=>n>off[i])??src.length
    const piece=src.subarray(off[i],end)
    pieces.push(piece)
    header.writeBigInt64LE(BigInt(start),4+i*8);start+=piece.length
  }
  return Buffer.concat(pieces)
}
