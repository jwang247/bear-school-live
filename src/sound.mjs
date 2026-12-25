// This board only plays the two embedded, pre-recorded Sound assets. Cue
// offsets are in seconds, measured in the original isolated effects take.
export const cuts={
  sleigh:[0,1.83,.79],ding:[1.949,.95,1.02],click:[7.95,.58,.75],
  applause:[9.946,2,.62],shimmer:[14.05,2.93,2.08],tinkle:[16.992,1.89,.73]
}
export function cueName(e){
  if(e.type==='giftFx')return {douyin:'sleigh',beer:'shimmer',rose:'tinkle',candy:'click',
    flowers:'applause',duck:'ding',love:'shimmer',bouquet:'sleigh',glasses:'applause',principal:'shimmer',swan:'tinkle'}[e.kind]
  if(e.type==='giftSnap')return 'click'
  return {basket:'applause',bell:'sleigh',snow:'shimmer',photo:'click',celebrate:'applause',correct:'applause',
    step:'click',join:'ding',warn:'ding',caught:'click',glint:'tinkle',reply:'ding',
    paper:'click',quiz:'ding',win:'applause',departure:'sleigh',butterfly:'shimmer'}[e.type]
}
// Shared limiting for the stream and exported rehearsal. Fast comments never
// queue a backlog of sounds. Each distinct effect has a minimum interval.
export function cueTrack(){
  const last=new Map()
  let previous=-10
  return (e,now)=>{
    const k=cueName(e)
    if(!k)return
    const important=['giftFx','giftSnap','show','snow','photo','celebrate','bell'].includes(e.type)
    if(!important&&now-previous<.36||now-(last.get(k)??-10)<(important?.55:Math.max(.72,cuts[k][1]-.15)))return
    last.set(k,now);previous=now
    return k
  }
}
// WebView2 renders in another process. Mix voices, bells and background music
// on a single clock and send only the final stereo samples to the native app.
export async function windowsOutput(sound,presenter){
  const context=new AudioContext({sampleRate:48000,latencyHint:'interactive'})
  sound.output=context.createGain()
  presenter.player.output=context.createGain()
  await context.audioWorklet.addModule('pcm-worklet.js')
  const mixer=new AudioWorkletNode(context,'school-mixer',{channelCount:2,channelCountMode:'explicit'})
  mixer.port.onmessage=e=>{
    if(sound.suspended||(!sound.music&&!sound.fx&&!presenter.enabled))return
    const data=btoa(String.fromCharCode(...new Uint8Array(e.data)))
    window.chrome.webview.postMessage('pcm '+data)
  }
  sound.output.connect(mixer)
  presenter.player.output.connect(mixer)
  mixer.connect(context.destination)
}
export class SoundBoard{
  constructor(){
    this.fx=false;this.music=false;this.suspended=false
    this.bank={};this.playing=new Set();this.select=cueTrack()
  }
  async load(key){
    if(!this.bank[key]){
      const raw=atob(document.getElementById('recording-'+key).textContent.trim())
      const bytes=Uint8Array.from(raw,s=>s.charCodeAt(0))
      this.bank[key]=this.ctx.decodeAudioData(bytes.buffer)
    }
    return this.bank[key]
  }
  async set(k,value){
    if(!['fx','music'].includes(k))return
    this[k]=!!value
    if(!value){
      if(k==='music'){this.loop?.stop();this.loop=null}
      else for(const source of this.playing)source.stop()
      return
    }
    try{
      this.ctx??=this.output?.context??new AudioContext()
      if(!this.suspended)await this.ctx.resume()
      const data=await this.load(k)
      if(!this[k])return
      if(k==='music'&&!this.loop){
        const source=this.loop=this.ctx.createBufferSource(),gain=this.ctx.createGain()
        source.buffer=data;source.loop=true;gain.gain.value=.37
        source.connect(gain).connect(this.output??this.ctx.destination);source.start()
      }
      if(k==='fx'){this.data=data;this.fire('tinkle')}
    }catch(error){
      this[k]=false;delete this.bank[k]
      console.warn('音频未能播放',error)
    }
  }
  fire(name){
    if(!this.fx||this.suspended||!this.data||!name||this.playing.size>4)return
    const [at,len,volume]=cuts[name],ctx=this.ctx,now=ctx.currentTime
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=this.data
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(volume,now+.006)
    gain.gain.setValueAtTime(volume,now+len-.09)
    gain.gain.linearRampToValueAtTime(0,now+len)
    source.connect(gain).connect(this.output??ctx.destination)
    this.playing.add(source);source.onended=()=>{this.playing.delete(source);source.disconnect();gain.disconnect()}
    source.start(now,at,len)
  }
  play(e){if(this.fx&&!this.suspended&&this.ctx)this.fire(this.select(e,this.ctx.currentTime))}
  update(paused,speaking=false){
    if(this.output&&this.speaking!==speaking){
      this.speaking=speaking
      this.output.gain.setTargetAtTime(speaking?.36:1,this.output.context.currentTime,speaking?.035:.2)
    }
    if(paused===this.suspended)return
    this.suspended=paused
    const ctx=this.output?.context??this.ctx
    if(!ctx)return
    if(paused)ctx.suspend()
    else if(this.output||this.music||this.fx)ctx.resume()
  }
}
