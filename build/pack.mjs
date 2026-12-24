import {createRequire} from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
const require=createRequire(import.meta.url)
const mod=fs.existsSync('node_modules/esbuild')?'node_modules':'../deps/node_modules'
const esbuild=require(path.resolve(mod,'esbuild'))
const license=fs.readFileSync(path.resolve(mod,'three/LICENSE'),'utf8')
export async function pack(entry='src/main.mjs',name='index.html',body='<main id="mount"></main>',css='src/style.css'){
  const bundle=await esbuild.build({entryPoints:[path.resolve(entry)],bundle:true,minify:true,legalComments:'none',write:false,format:'iife',platform:'browser',target:['chrome115','safari17'],nodePaths:[path.resolve(mod)],charset:'utf8'})
  const code=bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
  const style=css?fs.readFileSync(css,'utf8'):''
  if(entry==='src/main.mjs'){
    for(const [id,file] of [['music','winter.mp3'],['fx','bells.wav']]){
      body+='<script type="text/plain" id="recording-'+id+'">'+fs.readFileSync(path.join('media',file)).toString('base64')+'</script>'
    }
  }
  const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';script-src \'unsafe-inline\';img-src data: blob:;media-src data: blob:;worker-src blob:;connect-src \'none\';font-src data:;"><title>熊熊小学圣诞联欢会</title><style>'+style+'</style></head><body>'+body+'<!-- Three.js\n'+license+'--><script>'+code+'</script></body></html>'
  fs.mkdirSync(path.dirname(name),{recursive:true});fs.writeFileSync(name,html);console.log('Built',name,Buffer.byteLength(html))
}
if(process.argv[1].endsWith('pack.mjs'))await pack('src/main.mjs',process.argv[2]||'dist/index.html')
