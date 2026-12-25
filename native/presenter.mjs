// Private JSONL pipe to BearRun's existing offline workers. The host chooses
// the project directory. Messages cannot select paths, profiles or executables.
import {accessSync,constants,existsSync,lstatSync,readFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'
import {createInterface} from 'node:readline'

const HOST='主持人'
const roles=[HOST,'一二','布布']
const offline='off'
const runHome=()=>resolve(process.env.BEAR_RUN_HOME||join(homedir(),'Desktop','bear-run-live'))
const load=file=>import(pathToFileURL(file).href)

async function macPresenter(root){
  const selected=join(root,'.mac-runtime','presenter-profile')
  let profile
  try{
    const stat=lstatSync(selected)
    if(stat.isFile()&&stat.size<=32)profile=readFileSync(selected,'utf8').trim()
  }catch{}
  if(!/^\d{8}-\d{4}$/.test(profile))return null
  const {personalVoice}=await load(join(root,'tools','host-voice','personal-voice.mjs'))
  const voice=personalVoice(profile)
  if(!voice)throw Error('个人声线不可用')
  return voice
}

async function sources(root,platform){
  const game=join(root,'跑操团V12')
  const windows=platform==='win32'
  const voiceRoot=join(root,'互动直播V8','voice-runtime')
  const python=windows?join(root,'runtime','python','python.exe'):join(root,'.mac-runtime','python3')
  const packages=join(windows?voiceRoot:join(root,'.mac-runtime'),'packages')
  const result={}
  try{
    const {speechText}=await load(join(game,'companion.mjs'))
    if(typeof speechText!=='function')throw Error()
    result.speechText=speechText
  }catch{
    result.localError='找不到跑操团语音组件，请检查 bear-run-live 目录或 BEAR_RUN_HOME'
    return result
  }
  // BearRun's Windows loader owns the local profile, model and worker.
  // Missing or incomplete profiles can still use the bundled Mandarin host.
  if(windows){
    try{
      const {windowsVoice}=await load(join(root,'tools','host-voice','windows-voice.mjs'))
      result.personal=windowsVoice()
    }catch{}
  }else{
    try{result.personal=await macPresenter(root)}
    catch{result.personalError='已选个人声线不可用，请检查跑操团个人档和语音运行环境'}
  }
  try{
    accessSync(python,constants.X_OK)
    accessSync(join(game,'speak.py'),constants.R_OK)
    for(const pkg of ['sherpa_onnx','numpy','scipy'])accessSync(join(packages,pkg),constants.R_OK)
    const model=join(voiceRoot,'kokoro-int8-multi-lang-v1_1')
    for(const file of ['model.int8.onnx','voices.bin','tokens.txt','lexicon-zh.txt'])accessSync(join(model,file),constants.R_OK)
    const {LocalVoice}=await load(join(game,'local-voice.mjs'))
    if(typeof LocalVoice!=='function')throw Error()
    result.LocalVoice=LocalVoice
  }catch{
    result.localError='跑操团通用主持和双熊语音缺少本机 Python、语音组件或模型'
  }
  return result
}

// Both BearRun engines already validate their PCM output. Keep anything
// else (e.g. a diagnostic string) out of the bridge's audio field.
function wav(audio){
  if(typeof audio!=='string'||audio.length>1_100_000||!/^UklGR[A-Za-z0-9+/]+=*$/.test(audio))return false
  const bytes=Buffer.from(audio,'base64')
  return bytes.length>=44&&bytes.toString('ascii',8,12)==='WAVE'&&bytes.readUInt32LE(4)+8===bytes.length
}

const runtimeFor=root=>process.platform==='win32'&&!existsSync(join(root,'.mac-runtime'))?'win32':'darwin'
export async function openPresenter(send,{root=runHome(),platform=runtimeFor(root),
  timeoutMs=platform==='win32'?11500:9000,warmMs=platform==='win32'?12000:3000}={}){
  const {LocalVoice,personal,personalError,localError,speechText}=await sources(root,platform)
  let local,active,closed=false,ending=false
  function drop(engine){
    if(engine===local)local=undefined
    try{engine?.close()}catch{}
  }
  function finish(job,result,stop=false){
    if(active!==job)return
    active=null
    clearTimeout(job.timer)
    if(stop){
      job.controller.abort()
      drop(job.engine)
    }
    if(!closed)send({id:job.id,op:'speak',mode:job.mode,...result})
    if(ending)close()
  }
  // Windows workers can drain a cancelled request without reloading a model.
  function cancel(job){
    job.controller.abort()
    finish(job,{ok:false,msg:'本次播报已取消'},platform!=='win32')
  }
  async function speak(job,role,text){
    const {engine,controller:{signal},mode}=job
    try{
      if(mode==='personal'){
        const until=Date.now()+warmMs
        while(!engine.ready&&Date.now()<until){
          await wait(60,null,{signal})
          if(!signal.aborted)engine.warm()
        }
        if(!engine.ready)return finish(job,{ok:false,msg:'个人声线还在预热，请稍后重试'})
      }else if(engine.busy){
        const until=Date.now()+timeoutMs
        while(engine.busy&&Date.now()<until)await wait(40,null,{signal})
        if(engine.busy)return finish(job,{ok:false,msg:'本机语音合成超时'},true)
      }
      if(signal.aborted)return
      job.timer=setTimeout(()=>finish(job,{ok:false,msg:'本机语音合成超时'},true),timeoutMs)
      const options={signal,timeoutMs}
      const audio=mode==='personal'?await engine.render(text,options):await engine.render(role,text,options)
      if(active!==job)return
      if(!wav(audio))return finish(job,{ok:false,msg:'本机语音未生成有效音频，请检查跑操团语音环境'},mode!=='personal')
      finish(job,{ok:true,audio,...(mode==='demo'?{msg:'通用主持试听声线'}:{})})
    }catch{
      finish(job,{ok:false,msg:'本机语音合成失败'},true)
    }
  }
  function request(data){
    if(closed)return
    const id=Number.isSafeInteger(data?.id)?data.id:null
    const op=['probe','speak','cancel'].includes(data?.op)?data.op:'error'
    const reply=(ok,msg,mode=offline)=>send({id,op,ok,mode,msg})
    if(id===null||op==='error')return reply(false,'语音请求格式有误')
    if(op==='cancel'){
      const job=active?.id===id?active:null
      if(job)cancel(job)
      return reply(true,job?'已取消':'没有匹配的播报',job?.mode)
    }
    const role=data.role??(op==='probe'?HOST:null)
    if(!roles.includes(role))return reply(false,'请选择主持人、一二或布布')
    if(role===HOST&&personalError)return reply(false,personalError)
    const mode=role!==HOST?'bears':personal?'personal':'demo'
    if(mode!=='personal'&&localError)return reply(false,localError)
    if(op==='speak'){
      if(active)return reply(false,'正在播报上一句',mode)
      const text=data.text
      if(!speechText(text)||!/[\u3400-\u9fff]/u.test(text)||/\d{5}/.test(text))
        return reply(false,'请使用两到四十八字中文短句和中文标点',mode)
    }
    let engine
    try{
      engine=mode==='personal'?personal:(local??=new LocalVoice({timeoutMs}))
      engine.warm()
    }catch{
      drop(engine)
      return reply(false,'跑操团语音预热失败')
    }
    if(op==='probe'){
      const msg=mode==='bears'?'跑操团双熊本机声线':mode==='demo'?'未启用个人声线，使用通用主持试听声线':
        engine.ready?'个人主持声线已就绪':'个人主持声线预热中'
      return reply(true,msg,mode)
    }
    active={id,mode,engine,controller:new AbortController()}
    void speak(active,role,data.text)
  }
  function close(){
    if(closed)return
    closed=true
    if(active)finish(active,{ok:false},true)
    drop(local);drop(personal)
  }
  // A one-shot stdin pipe may reach EOF while the final utterance is still
  // rendering. Allow just that bounded job to finish. Signals stop it now.
  function end(){ending=true;if(!active)close()}
  return {request,close,end}
}

async function main(){
  const presenter=await openPresenter(packet=>process.stdout.write(JSON.stringify(packet)+'\n'))
  const input=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false})
  const stop=()=>{presenter.close();input.close();process.stdin.destroy()}
  for(const signal of ['SIGINT','SIGTERM','SIGHUP'])process.once(signal,stop)
  process.stdout.on('error',stop)
  process.stdin.on('error',stop)
  input.on('close',presenter.end)
  input.on('line',line=>{
    let data
    try{if(line.length<=4096)data=JSON.parse(line)}catch{}
    presenter.request(data)
  })
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  main().catch(()=>{process.exitCode=1})
