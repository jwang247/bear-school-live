import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {avatarColumn,encodeAvatar,locateAvatar,portraitMasks,validAvatar} from '../src/avatar.mjs'
import {readPanel,WatchList} from '../src/reader.mjs'
import {SchoolClass,SEATS} from '../src/engine.mjs'

// No window capture, account data, files or remote photos. Colors make it
// possible to tell whether a row has accidentally picked up a neighbor.
const regions={top:.055,split:.329,bottom:.914}
const words=[
  {s:'小鹿 送出了 小心心 × 3',x:125/840,y:175/1440,h:34/1440,w:.6,q:.95},
  {s:'小满 送出了 小心心 × 1',x:125/840,y:285/1440,h:34/1440,w:.6,q:.91}
]
const [deer,full]=readPanel(words,regions)
const data=c=>c.getContext('2d').getImageData(0,0,c.width,c.height)
function sample(width=840,style='portrait'){
  const c=createCanvas(width,Math.round(width*12/7)),ctx=c.getContext('2d')
  ctx.scale(width/840,width/840)
  ctx.fillStyle='#2c2c2c';ctx.fillRect(0,0,840,1440)
  function dot(x,y,r,tint){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=tint;ctx.fill()
  }
  for(const [y,tint] of [[192,'#eb6c85'],[302,'#28bda4']]){
    ctx.fillStyle=tint
    if(style==='square'){ctx.fillRect(41,y-26,52,52);ctx.fillStyle='#fff';ctx.fillRect(53,y-13,28,26)}
    if(style==='bar')ctx.fillRect(20,y-3,460,6)
    if(style==='dot')dot(67,y,26,tint)
    if(style==='portrait'){dot(67,y,26,tint);dot(67,y+2,15,'#fffcea');dot(67,y+4,4,'#753c21')}
    if(style==='level'){
      ctx.beginPath();ctx.roundRect(41,y-21,62,42,8);ctx.fill()
      ctx.fillStyle='#fff';ctx.font='bold 19px system-ui';ctx.fillText('LV.12',45,y+7)
    }
    // A convincing circle on the right is a gift, never an avatar.
    dot(444,y,25,tint);dot(444,y,12,'#fff')
  }
  return c
}
function encode(canvas,box){
  const doc=globalThis.document
  globalThis.document={createElement:t=>{assert.equal(t,'canvas');return createCanvas(1,1)}}
  try{return encodeAvatar(canvas,box)}finally{
    if(doc===undefined)delete globalThis.document
    else globalThis.document=doc
  }
}
test('不同缩放下各取礼物昵称左侧同一行，标定只留下位置，原始图像不变',()=>{
  for(const width of [420,525,620,630,840,1080]){
    const c=sample(width),img=data(c),s=width/840
    const before=img.data.slice()
    const masks=portraitMasks(img)
    assert.equal(masks.length,2,'mask count at '+width)
    const col=avatarColumn({x:41*s,y:166*s,d:52*s},[deer,full],c.width,c.height)
    assert.deepEqual(Object.keys(col).sort(),['d','dy','x'])
    for(const [row,y] of [[deer,192],[full,302]]){
      for(const calibration of [null,col]){
        const b=locateAvatar(img,row,regions,calibration)
        assert.ok(b,'missing '+row.name+' at '+width)
        assert.ok(Math.abs(b.x+b.d/2-67*s)<4&&Math.abs(b.y+b.d/2-y*s)<4)
        assert.ok(Math.abs(b.d-52*s)<6&&b.x+b.d<=row.left*c.width)
      }
    }
    assert.deepEqual(img.data,before)
  }
})
test('空白、线条、纯色圆点和等级栏不当头像，方形照片需手工标定',()=>{
  for(const style of ['blank','bar','dot','level','square']){
    const img=data(sample(840,style))
    assert.equal(locateAvatar(img,deer,regions),null,style)
    const col=avatarColumn({x:41,y:166,d:52},[deer],840,1440)
    if(style==='square')assert.ok(locateAvatar(img,deer,regions,col))
    if(style==='blank'||style==='dot')assert.equal(locateAvatar(img,deer,regions,col),null)
  }
})
test('头像框不得跨进评论区、昵称、相邻行或越界区域，缺少图片及异常值安全回退',()=>{
  const c=sample(),img=data(c),box={x:41,y:166,d:52}
  for(const b of [null,{...box,x:NaN},{...box,x:-1},{...box,x:108},{...box,d:8},{...box,y:220},{...box,y:Infinity}]){
    assert.equal(avatarColumn(b,[deer],840,1440),null)
  }
  for(const picture of [null,{}, {width:840,height:1440,data:new Uint8Array(20)}]){
    assert.equal(locateAvatar(picture,deer,regions),null)
    assert.deepEqual(portraitMasks(picture),[])
  }
  for(const row of [null,{...deer,source:'chat'},{...deer,mid:NaN},{...deer,h:Infinity},{...deer,left:.045}]){
    assert.equal(locateAvatar(img,row,regions),null)
  }
  for(const clip of [{...regions,top:.13},{...regions,split:.135},{...regions,split:NaN}]){
    assert.equal(locateAvatar(img,deer,clip),null)
  }
  assert.equal(locateAvatar(img,deer,regions,{x:.05,d:.06,dy:.2}),null)
  assert.equal(encode(c,{...box,d:2000}),'')
  assert.equal(encode(c,{...box,x:NaN}),'')
})
test('只接受本机 64 像素 JPEG 缩略图，头像按昵称换位，不进入记录或状态快照',async()=>{
  const c=sample(),img=data(c)
  const a=encode(c,locateAvatar(img,deer,regions)),b=encode(c,locateAvatar(img,full,regions))
  assert.ok(validAvatar(a)&&validAvatar(b));assert.notEqual(a,b)
  for(const [uri,pink] of [[a,true],[b,false]]){
    const photo=await loadImage(Buffer.from(uri.split(',')[1],'base64'))
    assert.equal(photo.width,64);assert.equal(photo.height,64)
    const ctx=createCanvas(64,64).getContext('2d');ctx.drawImage(photo,0,0)
    const [r,g]=ctx.getImageData(8,32,1,1).data
    assert.ok(pink?r>g+60:g>r+60)
    assert.ok(ctx.getImageData(1,1,1,1).data[0]>200,'uncropped screen corner')
  }
  for(const value of [undefined,null,'https://example.invalid/avatar.jpg','file:///tmp/person','data:image/svg+xml,<svg/>','data:image/jpeg;base64,/9j/AA==',c.toDataURL('image/jpeg'),a.slice(0,-20),a+'x'.repeat(12800)]){
    assert.equal(validAvatar(value),false)
  }
  const game=new SchoolClass(),watch=new WatchList()
  watch.observe([],0)
  for(const t of [.4,.8,1.2]){
    for(const e of watch.observe([{...deer,avatar:a},{...full,avatar:b}],t))assert.ok(game.handle(e))
  }
  assert.equal(game.count,2);assert.equal(game.giftTotal,4)
  const pa=game.match(deer.name),pb=game.match(full.name),old=pa.seat
  assert.ok(game.swap(pa,pb.seat));assert.equal(game.spots[old].avatar,b)
  assert.equal(game.match(deer.name).avatar,a);assert.equal(game.match(full.name).avatar,b)
  game.gift('小鹿','抖音',1,b);game.gift('小鹿','小心心',1,'https://example.invalid')
  assert.equal(game.match('小鹿').avatar,a)
  assert.equal(JSON.stringify(game.snapshot()).includes('data:image'),false)
  for(const track of watch.table.values())assert.equal(JSON.stringify(track).includes('data:image'),false)
  for(let i=2;i<SEATS;i++)game.gift('同学'+i,'小心心')
  game.gift('候场','小心心',1,a);assert.deepEqual(game.snapshot().queue,['候场'])
  assert.equal(JSON.stringify(game.snapshot()).includes('data:image'),false)
  game.leave(pa)
  assert.equal(game.match('候场').avatar,a)
})
