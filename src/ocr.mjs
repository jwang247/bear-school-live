import {parseRow} from './reader.mjs'
import {giftInfo} from './rules.mjs'
import {portraitMasks} from './avatar.mjs'
// Embedded OCR entry. The host has supplied both the WASM module and the language
// bytes before this function runs. No network requests, local server or file cache.
export function createRecognizer(mod,bytes) {
  mod.FS.writeFile('chi_sim.traineddata',bytes)
  const api=new mod.TessBaseAPI()
  mod.FS.writeFile('bearschool.cfg','user_defined_dpi 240\n')
  if(api.Init(null,'chi_sim',1,'bearschool.cfg')!==0)throw Error('中文模型无法加载')
  api.SetVariable('tessedit_pageseg_mode','6')
  api.SetVariable('user_defined_dpi','240')
  api.SetVariable('classify_enable_learning','0')
  function pass({rgba,width:w,height:h},single=false){
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<=0||h<=0||!rgba||rgba.length!==4*w*h||w*h>6400000)throw Error('无效画面')
    const data=mod._malloc(w*h)
    if(!data)throw Error('内存不足')
    try{
      // Invert the dark companion window, and increase contrast on colored text.
      let brightness=0,k=0
      for(let i=0;i<w*h;i+=127){brightness+=rgba[i*4+1];k++}
      const dark=brightness/k<124
      for(let i=0;i<w*h;i++){
        let j=i*4,b=(rgba[j]+rgba[j+1]*2+rgba[j+2])/4
        mod.HEAPU8[data+i]=Math.min(255,Math.max(0,(dark?237-b:b-15)*1.38))
      }
      if(!single)for(const {cx,cy,rad} of portraitMasks({data:rgba,width:w,height:h})){
        const l=Math.max(0,Math.floor(cx-rad-2)),r=Math.min(w,Math.ceil(cx+rad+2))
        for(let y=Math.max(0,Math.floor(cy-rad-2));y<Math.min(h,Math.ceil(cy+rad+2));y++){
          mod.HEAPU8.fill(255,data+y*w+l,data+y*w+r)
        }
      }
      api.SetImage(data,w,h,1,w)
      api.Recognize(null)
      const tsv=api.GetTSVText().trimEnd()
      let rows=[],current
      for(let ln of tsv.split('\n')){
        const a=ln.split('\t')
        if(a[0]==='4'){
          current={s:'',x:+a[6]/w,y:+a[7]/h,w:+a[8]/w,h:+a[9]/h,qs:[],last:0}
          rows.push(current)
        }else if(current&&a[0]==='5'&&a[11]){
          const gap=(+a[6]-current.last)
          const insert=gap>Math.max(5,.3*current.h*h)
          current.s+=(insert&&current.s?' ':'')+a[11]
          current.last=+a[6]+ +a[8];current.qs.push(+a[10]/100)
        }
      }
      return rows.filter(r=>r.s&&r.qs.length).map(({s,x,y,w,h,qs})=>{
        const mean=qs.reduce((a,b)=>a+b,0)/qs.length
        return {s:s.replace(/([\p{Script=Han}])\s+(?=[\p{Script=Han}])/gu,'$1'),x,y,w,h,q:mean}
      })
    }finally{
      api.Clear();mod._free(data)
    }
  }
  function recognize(frame){
    const {width:w,height:h,rgba}=frame
    const rows=pass(frame)
    let attempts=0
    for(const row of rows){
      if(attempts>=3)break
      if(!/送|赠|打赏/.test(row.s))continue
      const rejected=parseRow(row.s,'gift')
      if(rejected?.type!=='review'||!rejected.name||!rejected.gift||rejected.gift==='图标未识别'||giftInfo(rejected.gift))continue
      attempts++
      // Re-read only an unrecognized receipt. Require two exact reads of the
      // same known gift and unchanged sender and quantity. Never guess by edit
      // distance, substitute a lookalike character or modify the user's name.
      const x=Math.max(0,Math.floor(row.x*w-10)),y=Math.max(0,Math.floor(row.y*h-12))
      const sw=Math.min(w-x,Math.round(row.w*w+22)),sh=Math.min(h-y,Math.round(row.h*h+24))
      if(sw<80||sh<16||sh>h*.15||sw*sh>320000)continue
      let first=null
      for(const scale of [1,1.2]){
        const width=Math.round(sw*scale),height=Math.round(sh*scale),part=new Uint8ClampedArray(width*height*4)
        for(let v=0;v<height;v++){
          if(scale===1){
            const p=4*((y+v)*w+x)
            part.set(rgba.subarray(p,p+4*width),4*v*width);continue
          }
          const ry=Math.max(0,(v+.5)*sh/height-.5),vy=Math.floor(ry),fy=ry-vy
          for(let u=0;u<width;u++){
            const rx=Math.max(0,(u+.5)*sw/width-.5),ux=Math.floor(rx),fx=rx-ux
            const p=((y+vy)*w+x+ux)*4,j=(v*width+u)*4
            const right=ux+1<sw?4:0,down=vy+1<sh?4*w:0
            for(let a=0;a<3;a++){
              const upper=(1-fx)*rgba[p+a]+fx*rgba[p+a+right]
              const lower=(1-fx)*rgba[p+a+down]+fx*rgba[p+a+down+right]
              part[j+a]=(1-fy)*upper+fy*lower
            }
            part[j+3]=255
          }
        }
        const retry=pass({rgba:part,width,height},true)
        if(retry.length!==1||retry[0].q<.55)break
        const e=parseRow(retry[0].s,'gift')
        if(e?.type!=='gift'||e.name!==rejected.name||e.count!==rejected.count)break
        if(first&&first.gift===e.gift){row.s=retry[0].s;row.q=Math.min(row.q,retry[0].q,first.q)}
        first={gift:e.gift,q:retry[0].q}
      }
    }
    return rows
  }
  return {recognize,release(){api.End();mod.destroy(api)}}
}
