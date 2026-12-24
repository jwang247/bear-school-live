import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {pack} from './pack.mjs'
import {languageData,ocrDir} from './lstm.mjs'
const require=createRequire(import.meta.url)
const esbuild=require(path.resolve(fs.existsSync('node_modules/esbuild')?'node_modules':'../deps/node_modules','esbuild'))
const base=path.join(ocrDir,'tesseract.js-core')
const core=fs.readFileSync(path.join(base,'tesseract-core-simd-lstm.js'),'utf8')
const wasm=fs.readFileSync(path.join(base,'tesseract-core-simd-lstm.wasm'))
const lang=languageData()
const notice=['README.md','Apache-2.0.txt','Leptonica.txt','Tessdata-MIT.txt'].map(name=>
  fs.readFileSync(path.join('notices',name),'utf8')).join('\n\n')
const compiled=await esbuild.build({entryPoints:['src/ocr-worker.mjs'],bundle:true,write:false,minify:true,format:'iife',charset:'utf8',target:['chrome115','safari17']})
function data(id,text){return '<script type="text/plain" id="school-'+id+'">'+text.replace(/<\/script/gi,'<\\/script')+'</script>'}
const body='<main id="mount"></main>'+data('wasm',wasm.toString('base64'))+data('lang',lang.toString('base64'))+data('worker',core+'\n;\n'+compiled.outputFiles[0].text)+data('license',notice)
const dest=process.argv[2]||'dist/portable.html'
await pack('src/main.mjs',dest,body)
const raw=fs.readFileSync(dest,'utf8').replace("script-src 'unsafe-inline';","script-src 'unsafe-inline' 'wasm-unsafe-eval';")
fs.writeFileSync(dest,raw)
