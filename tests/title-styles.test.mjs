import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas,Path2D} from '@napi-rs/canvas'
import {paintPartyTitle,titleStyles,DEFAULT_TITLE_STYLE} from '../src/title-styles.mjs'

const words='圣诞联欢会'

test('标题选择包含原版和十款独立命名的新版，编号交给界面显示',()=>{
  assert.ok(Array.isArray(titleStyles))
  assert.equal(titleStyles.length,11)
  assert.equal(DEFAULT_TITLE_STYLE,9)
  assert.equal(titleStyles[DEFAULT_TITLE_STYLE],'雪人围巾')
  for(const name of titleStyles){
    assert.equal(typeof name,'string')
    assert.ok(name.trim())
    assert.doesNotMatch(name.normalize('NFKC').trim(),/^(?:第?\d+(?!D)|第?[一二三四五六七八九十]+[、.\s:号版款])/u)
  }
  assert.equal(new Set(titleStyles.map(s=>s.trim())).size,11)
})

function checkText(c){
  // Vector outlines need no text calls. For glyphs drawn with Canvas text,
  // accept individual letters, chunks, a full phrase, and repeated outlines.
  for(const method of ['strokeText','fillText']){
    const original=c[method].bind(c)
    c[method]=(text,...args)=>{
      for(const part of String(text).match(/\p{Script=Han}+/gu)||[])
        assert.ok(words.includes(part),'标题绘制了额外文字 '+part)
      original(text,...args)
    }
  }
}

function state(c){
  const m=c.getTransform()
  return [[m.a,m.b,m.c,m.d,m.e,m.f],c.getLineDash(),c.lineDashOffset,c.lineCap,c.lineJoin,
    c.lineWidth,c.miterLimit,c.globalAlpha,c.globalCompositeOperation,c.filter,c.shadowBlur,
    c.shadowColor,c.shadowOffsetX,c.shadowOffsetY,c.font,c.textAlign,c.textBaseline,c.imageSmoothingEnabled]
}

// The Node fillStyle/strokeStyle getters can retain stale values after a
// restore. Check both actual paint colors and the caller's clip instead.
function swatches(c){
  c.save();c.resetTransform()
  c.fillRect(0,0,8,8);c.strokeRect(14,2,10,10)
  const data=c.getImageData(0,0,30,16).data
  c.clearRect(0,0,30,16);c.restore()
  return data
}

function render(index,scale){
  const w=900*scale,h=1600*scale
  const c=createCanvas(w,h).getContext('2d')
  const label=titleStyles[index]+' ×'+scale
  checkText(c)
  const base=state(c)
  c.save();c.scale(scale,scale)
  c.lineJoin='round';c.lineCap='round';c.lineWidth=3
  c.fillStyle='#ad28c9';c.strokeStyle='#16a857'
  const before=state(c),colors=swatches(c)
  paintPartyTitle(c,index)
  assert.deepEqual(state(c),before,label+' 改变了绘图状态')
  const pixels=c.getImageData(0,0,w,h).data
  assert.deepEqual(swatches(c),colors,label+' 改变了填色、描边或裁剪范围')
  c.restore()
  assert.deepEqual(state(c),base,label+' 未配对保存与恢复操作')

  let x0=w,x1=0,y0=h,y1=0
  const columns=new Uint32Array(w)
  for(let i=3;i<pixels.length;i+=4){
    if(pixels[i]<8)continue
    const n=i>>>2,x=n%w,y=Math.floor(n/w)
    x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
    columns[x]++
  }
  const [left,right,top,bottom]=[x0,x1,y0,y1].map(v=>Math.round((v+.5)/scale))
  const pad=Number.isInteger(index)&&index>0&&index<titleStyles.length?2:5
  const where=label+' 墨迹范围 '+[left,right,top,bottom].join('、')
  assert.ok(right-left>=150&&bottom-top>=23,where+' 过小或空白')
  assert.ok(left>=299-pad&&right<=607+pad&&top>=48-pad&&bottom<=115+pad,where+' 超出黑板标题区域')
  const density=[0,0,0,0,0]
  for(let x=x0;x<=x1;x++)density[Math.floor((x-x0)*5/(x1+1-x0))]+=columns[x]
  assert.ok(density.every(n=>n>40*scale*scale),label+' 标题局部空缺')
  if(scale===1)return c.getImageData(292,40,322,84).data
}

test('五字标题在三种舞台画质下可见、位置稳定，新版之间有可见差异',t=>{
  if(!globalThis.Path2D){
    globalThis.Path2D=Path2D
    t.after(()=>{delete globalThis.Path2D})
  }
  const samples=titleStyles.map((_,i)=>render(i,1))
  for(const index of [undefined,-1,1.5,titleStyles.length]){
    const fallback=render(index,1)
    assert.ok(fallback.every((v,i)=>v===samples[DEFAULT_TITLE_STYLE][i]),'未指定或无效的款式应回到雪人围巾')
  }
  for(const scale of [.8,1.2])for(let i=0;i<samples.length;i++)render(i,scale)
  for(const [i,a] of samples.entries())for(let j=0;j<i;j++){
    const b=samples[j]
    let changed=0
    for(let k=0;k<a.length;k+=4){
      const delta=Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2])
      if(Math.abs(a[k+3]-b[k+3])>=24||Math.max(a[k+3],b[k+3])>=64&&delta>=48)changed++
    }
    assert.ok(changed>=150,titleStyles[i]+' 与 '+titleStyles[j]+' 仅有 '+changed+' 个明显不同的像素')
  }
})
