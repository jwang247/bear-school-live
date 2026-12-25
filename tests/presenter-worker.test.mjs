import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {setImmediate as settle} from 'node:timers/promises'
import {openPresenter} from '../native/presenter.mjs'

// A single silent PCM sample. No voice files, network, or actual synthesizer
// are used by the tests, even on a Mac with a configured personal profile.
const silence='UklGRiYAAABXQVZFZm10IBAAAAABAAEAwF0AAIC7AAACABAAZGF0YQIAAAAAAA=='
const entry=fileURLToPath(new URL('../native/presenter.mjs',import.meta.url))
const text='欢迎来到熊熊小学！'
const speak=(id,role='主持人')=>({op:'speak',id,role,text})
const probe=(id,role)=>({op:'probe',id,role})
const localFile='跑操团V12/local-voice.mjs'

function fixture(t,{personal=false,missing=false}={}){
  const home=mkdtempSync(join(tmpdir(),'school-presenter-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const root=join(home,'Desktop','bear-run-live')
  const put=(file,body='')=>{
    const path=join(root,file)
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,body,{mode:0o700})
  }
  put('跑操团V12/companion.mjs',String.raw`
    export const speechText=s=>typeof s==='string'&&/^[\u3400-\u9fff0-9，。！？]{2,48}$/u.test(s)
  `)
  put('跑操团V12/speak.py')
  if(!missing)put('.mac-runtime/python3')
  for(const pkg of ['sherpa_onnx','numpy','scipy'])put('.mac-runtime/packages/'+pkg+'/.fixture')
  for(const file of ['model.int8.onnx','voices.bin','tokens.txt','lexicon-zh.txt'])
    put('互动直播V8/voice-runtime/kokoro-int8-multi-lang-v1_1/'+file)
  put(localFile,`
    export const mock={engines:[],calls:[],hold:false}
    export class LocalVoice {
      constructor(){mock.engines.push(this)}
      warm(){this.warmed=true}
      close(){this.closed=true}
      async render(role,text,options){
        if(!this.warmed||this.closed||process.argv.includes(text))throw Error('private')
        mock.calls.push({role,text,options})
        return mock.render?mock.render():'${silence}'
      }
    }
    process.on('exit',()=>{if(mock.engines.some(e=>!e.closed))process.exitCode=70})
  `)
  if(personal){
    put('.mac-runtime/presenter-profile','20000101-0000\n')
    put('tools/host-voice/personal-voice.mjs',`
      import {mock,LocalVoice} from '../../跑操团V12/local-voice.mjs'
      export function personalVoice(profile){
        if(profile!=='20000101-0000'||mock.unavailable)return null
        return new class extends LocalVoice{
          warm(){super.warm();this.closed=false}
          get ready(){return this.warmed&&!mock.hold}
          render(text,options){return super.render('personal',text,options)}
        }
      }
    `)
  }
  return {home,root}
}

async function bridge(t,options={}){
  const {root}=fixture(t,options)
  const {mock}=await import(pathToFileURL(join(root,localFile)).href)
  mock.unavailable=options.unavailable
  const output=[]
  const presenter=await openPresenter(r=>output.push(r),{root,timeoutMs:options.timeoutMs,warmMs:options.warmMs})
  t.after(()=>presenter.close())
  return {...presenter,output,mock}
}

async function lines(env,packets){
  const child=spawn(process.execPath,[entry],{stdio:['pipe','pipe','pipe'],env,timeout:4000})
  let out='',err=''
  child.stdout.setEncoding('utf8').on('data',s=>out+=s)
  child.stderr.setEncoding('utf8').on('data',s=>err+=s)
  child.stdin.end(packets.map(p=>typeof p==='string'?p:JSON.stringify(p)).join('\n')+'\n')
  const [code]=await new Promise((resolve,reject)=>{
    child.on('error',reject).once('close',(...args)=>resolve(args))
  })
  assert.equal(code,0);assert.equal(err,'')
  assert.ok(!out.includes(text)&&!out.includes('20000101-0000'))
  const replies=out.trimEnd().split('\n').map(s=>JSON.parse(s))
  assert.equal(replies.length,packets.length)
  return replies
}

test('标准输入输出逐行应答，默认桌面路径使用通用主持，关闭管道前完成最后一句',async t=>{
  const {home}=fixture(t)
  const [host,bear,bad,last]=await lines({HOME:home,USERPROFILE:home},[probe(1),probe(2,'一二'),'无效请求',speak(3)])
  assert.deepEqual([host.id,host.op,host.ok,host.mode],[1,'probe',true,'demo'])
  assert.match(host.msg,/通用/)
  assert.equal(bear.mode,'bears');assert.ok(bear.ok)
  assert.ok(!bad.ok);assert.equal(bad.mode,'off')
  assert.deepEqual([last.id,last.op,last.ok,last.mode,last.audio],[3,'speak',true,'demo',silence])
  assert.match(last.msg,/通用/)
})

test('指定目录选中个人档，个人预热时双熊仍可用，主持人不会借用通用声线',async t=>{
  const {root}=fixture(t,{personal:true})
  const [host,last]=await lines({BEAR_RUN_HOME:root,HOME:tmpdir()},[probe(1),speak(2)])
  assert.equal(host.mode,'personal');assert.equal(last.mode,'personal');assert.equal(last.audio,silence)
  const b=await bridge(t,{personal:true,warmMs:0})
  b.mock.hold=true;b.request(probe(3))
  assert.match(b.output[0].msg,/预热/);assert.equal(b.output[0].mode,'personal')
  b.request(speak(4))
  assert.equal(b.output.at(-1).ok,false);assert.equal(b.mock.calls.length,0)
  for(const [id,role] of [[5,'一二'],[6,'布布']]){
    b.request(speak(id,role));await settle()
    assert.equal(b.output.at(-1).mode,'bears');assert.equal(b.output.at(-1).audio,silence)
  }
  b.mock.hold=false;b.request(speak(7));await settle()
  assert.deepEqual(b.mock.calls.map(c=>c.role),['一二','布布','personal'])
  assert.ok(b.mock.calls.every(c=>c.text===text&&c.options.signal&&!c.options.signal.aborted))
  assert.equal(b.output.at(-1).mode,'personal')
  b.close();assert.ok(b.mock.engines.every(e=>e.closed))
})

test('缺少组件清楚报告，已选个人档若不可用不自动替换声线',async t=>{
  const b=await bridge(t,{missing:true})
  b.request(probe(1));b.request(speak(2,'布布'))
  assert.ok(b.output.every(r=>!r.ok&&r.mode==='off'&&r.msg.includes('缺少')))
  const p=await bridge(t,{personal:true,unavailable:true})
  p.request(probe(3));p.request(speak(4))
  assert.ok(p.output.every(r=>!r.ok&&r.mode==='off'&&r.msg.includes('个人')))
  p.request(probe(5,'一二'));assert.equal(p.output.at(-1).mode,'bears')
})

test('单句播报按编号取消，拒绝并发，已取消的音频不会串入新句',async t=>{
  const b=await bridge(t)
  let release
  b.mock.render=()=>new Promise(resolve=>release=resolve)
  b.request(speak(1,'一二'));b.request(speak(2))
  assert.equal(b.output.at(-1).ok,false);assert.equal(b.mock.calls.length,1)
  b.request({op:'cancel',id:2});assert.ok(!b.mock.engines[0].closed)
  b.request({op:'cancel',id:1})
  assert.ok(b.mock.engines[0].closed&&b.mock.calls[0].options.signal.aborted)
  assert.deepEqual(b.output.slice(-2).map(r=>[r.id,r.op,r.ok]),[[1,'speak',false],[1,'cancel',true]])
  b.mock.render=null;b.request(speak(3,'布布'))
  release(silence);await settle()
  assert.deepEqual(b.output.filter(r=>r.audio).map(r=>r.id),[3])
})

test('引擎卡住时超时回收，异常消息、非法输入和无效音频均不外传',async t=>{
  const b=await bridge(t,{timeoutMs:20})
  for(const value of ['','一二\n布布','观众12345','一'.repeat(49),123])
    b.request({...speak(1),text:value})
  b.request(speak(2,'其它'))
  assert.equal(b.mock.calls.length,0)
  b.mock.render=()=>{throw Error(text)}
  b.request(speak(3));await settle()
  b.mock.render=()=>text
  b.request(speak(4));await settle()
  b.mock.render=()=>new Promise(()=>{})
  b.request(speak(5))
  await new Promise(resolve=>setTimeout(resolve,50))
  assert.match(b.output.at(-1).msg,/超时/)
  assert.ok(b.mock.engines.every(e=>e.closed))
  assert.ok(b.output.every(r=>!r.ok&&!r.audio))
  assert.ok(!JSON.stringify(b.output).includes(text))
  b.mock.render=null;b.request(speak(6));await settle()
  assert.equal(b.output.at(-1).audio,silence)
})
