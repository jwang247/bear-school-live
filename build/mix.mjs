// Mix the two existing Sound recordings. This uses exactly the same offset
// table, rate limiter, demo commands and frame cadence as the running stage.
import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {SchoolClass} from '../src/engine.mjs'
import {showcase,lessons,lessonDuration} from '../src/showcase.mjs'
import {cuts,cueTrack} from '../src/sound.mjs'
const clubs=process.argv.includes('--clubs'),duration=clubs?lessonDuration:60
const output=process.argv[2]||'dist/tour.wav',select=cueTrack(),events=[]
let ready=false
const game=new SchoolClass({seed:73219,demo:true,notify:e=>{
  if(!ready)return
  const name=select(e,e.time)
  if(name)events.push({at:e.time,name})
}})
ready=true
const play=(clubs?lessons:showcase)(game)
for(let i=0;i<duration*30;i++)play(1/30)
const tags=events.map((_,i)=>'[copy'+i+']')
const graph=['[0:a]aresample=48000,aloop=loop=2:size=2880000,atrim=duration='+duration+',asetpts=PTS-STARTPTS,volume=1.06[bed]',
  '[1:a]aresample=48000,aformat=channel_layouts=stereo,asplit='+events.length+tags.join('')]
for(const [i,{at,name}] of events.entries()){
  const [offset,length,gain]=cuts[name],time=Math.round(at*1000)
  graph.push(tags[i]+'atrim=start='+offset+':duration='+length+',asetpts=PTS-STARTPTS,'+
    'afade=t=in:d=0.006,afade=t=out:st='+(length-.09).toFixed(3)+':d=0.09,volume='+(gain*2.24).toFixed(3)+
    ',adelay='+time+'|'+time+'[fx'+i+']')
}
graph.push('[bed]'+events.map((_,i)=>'[fx'+i+']').join('')+'amix=inputs='+(events.length+1)+
  ':duration=first:normalize=0,afade=t=out:st='+(duration-1)+':d=1[mix]')
fs.mkdirSync(path.dirname(output),{recursive:true})
const result=spawnSync(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-i','media/winter.mp3',
  '-i','media/bells.wav','-filter_complex',graph.join(';'),'-map','[mix]','-ar','48000','-c:a','pcm_s16le','-t',String(duration),output],{stdio:'inherit'})
if(result.error||result.status)throw result.error||Error('音频导出失败')
console.log(output,duration+' 秒，'+events.length+' 个音效')
