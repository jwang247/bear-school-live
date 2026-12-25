import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {World,Pool,pupilRig} from '../src/models.mjs'
import {SchoolClass,SEATS,aisle} from '../src/engine.mjs'
import {basketball,SWISH,RELEASE,HOOP,RADIUS,COURT} from '../src/basketball.mjs'
import {giftScene} from '../src/gift-art.mjs'
import {GIFT_SECONDS} from '../src/rules.mjs'
import {bubblePose,teacherVisit} from '../src/gift-layout.mjs'
import {bossPose,guardPose,AT_DESK,DEPART,SEATED,FAREWELL} from '../src/front.mjs'
import {SN} from '../src/projection.mjs'
import {LAP_START,LAP_END} from '../src/perimeter.mjs'
import {insetFloor} from '../src/lap-camera.mjs'

// Exercise the real rigs, scene traversal and instancing on Node without
// creating a WebGL context or writing any files.
function rehearsal(){
  const g=new SchoolClass({demo:true,fullDemo:true})
  for(const p of g.list())g.clearTrouble(p)
  const w=Object.assign(Object.create(World.prototype),{
    room:new Group(),deskShadows:[],
    actors:new Map(),things:new Map(),caps:true,
    teacher:pupilRig(3,0,1),guide:pupilRig(4,3,2),
    dynamic:new Pool(new Group(),true),
    shadows:{instanceMatrix:{},visible:true},shadow(x,y,width,depth){
      this.shadows.count++
      if(width===138&&depth===147)this.deskShadows.push([x,y,width,depth])
    },
    renderer:{render(){}}
  })
  return {g,w}
}

function visibleParts(rig){
  const parts=[]
  rig.r.traverseVisible(node=>{
    if(node.geo)parts.push(node.geo.id,node.ink.getHex(),...node.matrixWorld.elements)
  })
  return parts
}

test('满班礼物逐项中断，手势、服装、头饰、桌椅和灯下站位都能还原',()=>{
  const {g,w}=rehearsal(),lead=g.spots[26]
  const baseline=JSON.stringify(g.list())
  w.render(g,0)
  const rigs=[w.actors.get(lead.key),w.actors.get(g.buddy(lead).key),w.teacher,w.guide]
  const original=rigs.map(visibleParts)
  const furniture=w.deskShadows
  assert.equal(furniture.length,SEATS)
  for(const [i,[x,y,width,depth]] of furniture.entries()){
    const p=g.spots[i]
    assert.deepEqual([x,y,width,depth],[p.x,p.y+35,138,147])
  }
  const transform=a=>[...a.r.position.toArray(),...a.r.scale.toArray()]
  const positions=new Map(g.list().map(p=>[p.key,transform(w.actors.get(p.key))]))
  const teachers=[w.teacher,w.guide].map(transform)
  for(const [kind,duration] of Object.entries(GIFT_SECONDS)){
    g.giftFx={kind,duration,id:lead.key,mate:g.buddy(lead).key,target:g.spots[19].key,at:0}
    for(const d of [.14,duration*.56,duration-.18]){
      w.deskShadows=[]
      w.render(g,d)
      assert.equal(w.room.visible,true)
      assert.equal(w.shadows.visible,true)
      assert.deepEqual(w.deskShadows,furniture,kind+' changed the desk layout')
      for(const p of g.list()){
        if(p===lead)continue
        assert.deepEqual(transform(w.actors.get(p.key)),positions.get(p.key),kind+' moved or resized '+p.name)
      }
      if(['duck','glasses','principal','swan'].includes(kind))
        assert.deepEqual([w.teacher,w.guide].map(transform),teachers)
      assert.ok(w.shadows.count<=SEATS*2+8)
      for(const {mesh,n} of w.dynamic.map.values()){
        const transforms=mesh.instanceMatrix.array.subarray(0,n*16)
        assert.ok(transforms.every(Number.isFinite),kind)
      }
      if(kind==='glasses'&&d>2&&d<8){
        assert.equal(w.guards.length,4)
        assert.ok(w.guards.every(guard=>guard.tux.glasses.visible))
        assert.ok(rigs[0].tux.glasses.visible)
        assert.equal(w.carpet,undefined)
        for(const guard of w.guards){
          const pos=guard.r.position
          assert.ok(Math.abs(pos.x)+45*guard.r.scale.x<=84)
          assert.ok(pos.z*SN+800>=1060&&pos.z*SN+800<1181)
        }
      }
      if(kind==='duck'&&d>1&&d<10){
        assert.equal(rigs[0].style,'player')
        assert.ok(rigs[0].jersey.every(piece=>piece.visible))
        assert.ok(!rigs[0].hat.visible&&!rigs[0].bag.visible&&!rigs[0].scarf.visible)
        assert.ok(w.gym.ball.visible&&w.gym.hoop.net.visible)
        assert.equal(w.gym.base,undefined)
      }
      if(kind==='principal'){
        assert.ok(rigs[0].regalia.cap.visible&&rigs[0].regalia.robe.visible)
      }
    }
    g.giftFx=null
    w.render(g,0)
    assert.equal(w.room.visible,true)
    assert.deepEqual(rigs.map(visibleParts),original,kind)
    assert.equal(JSON.stringify(g.list()),baseline,kind)
  }
})

test('嘉豪沿外围连续运球，绕每一个座位恰好一圈，回到起点才跳投',()=>{
  const {g}=rehearsal(),p=g.spots[26]
  const first=basketball(p,LAP_START).player,last=basketball(p,LAP_END).player
  assert.ok(Math.hypot(last.x-first.x,last.y-first.y)<1e-6)
  assert.ok(first.y>1100&&Math.abs(first.x-450)<55)
  assert.ok(LAP_END<RELEASE&&RELEASE<SWISH&&SWISH<12)
  const angles=Array(SEATS).fill(0),leg=[]
  let prev=first
  for(let i=1;i<=720;i++){
    const d=LAP_START+(LAP_END-LAP_START)*i/720
    const {player:q,ball:b}=basketball(p,d)
    assert.equal(q.jump,0)
    assert.equal(b.k>0,true)
    assert.ok(q.lap>prev.lap&&Math.hypot(q.x-prev.x,q.y-prev.y)<5.5)
    assert.ok(Math.abs(q.heading-prev.heading)<.23)
    const lane=q.y>1050?'前':q.y<310?'后':q.x<40?'左':q.x>860?'右':null
    if(lane&&leg.at(-1)!==lane)leg.push(lane)
    for(const o of g.spots){
      const x=prev.x-o.x,y=prev.y-o.y,u=q.x-o.x,v=q.y-o.y
      assert.ok(Math.hypot(u,v)>60,'crossing seat '+o.seat)
      angles[o.seat]+=Math.atan2(x*v-y*u,x*u+y*v)
      const dx=Math.max(0,Math.abs(b.x-o.x)-52)
      const dy=Math.max(0,Math.abs(b.screen-o.y-16)-18)
      assert.ok(Math.hypot(dx,dy)>RADIUS*b.k,'ball on nameplate '+o.seat)
    }
    prev=q
  }
  assert.deepEqual(leg,['前','左','后','右','前'])
  for(const a of angles)assert.ok(Math.abs(a-2*Math.PI)<1e-6)
  assert.ok(basketball(p,RELEASE).player.jump>.9)
})

test('运球换手及入网特写不切球，结束后还原 30 席',()=>{
  const {g,w}=rehearsal(),p=g.spots[26]
  g.gift(p.name,'加油鸭')
  assert.equal(g.giftFx.kind,'duck')
  let prev=null,changes=0,bounces=0,highest=0
  for(let i=0;i<=12*100;i++){
    const t=i/100,q=basketball(p,t),b=q.ball,r=b.k*RADIUS
    if(prev&&t>LAP_START&&t<=LAP_END){
      if(prev.player.side*q.player.side<=0&&prev.player.side!==0)changes++
      if(prev.player.beat>.001&&q.player.beat<=.001)bounces++
    }
    if(b.k>0){
      assert.ok(b.x-r>=0&&b.x+r<=900)
      assert.ok(b.screen-r>241&&b.screen+r<1181)
    }
    if(t>=RELEASE&&t<=SWISH)highest=Math.max(highest,b.h)
    assert.ok(b.h>=COURT+r-1e-6&&Number.isFinite(b.x+b.y+b.screen+q.player.h))
    g.time=t
    const shot=giftScene(g)
    assert.ok(Number.isFinite(shot.x+shot.y+shot.w))
    if(b.k>0&&q.tracking<1){
      const h=shot.w*.666,top=Math.min(shot.y-h/2,1181-h)
      assert.ok(Math.abs(shot.x-b.x)+r<shot.w/2)
      assert.ok(b.screen-r>=top&&b.screen+r<=top+h,'cropped ball at '+t)
    }
    if(q.tracking>0){
      const {x,y}=insetFloor(q.player,b.x,b.y)
      assert.ok(x>35&&x<301&&y>110&&y<217)
    }
    prev=q
  }
  assert.equal(changes,3);assert.equal(bounces,18)
  assert.ok(highest>HOOP.h+55)
  const at=basketball(p,SWISH)
  for(const k of ['x','y','h'])assert.ok(Math.abs(at.ball[k]-HOOP[k])<.001)
  assert.ok(basketball(p,SWISH-.05).ball.h>HOOP.h)
  assert.ok(basketball(p,SWISH+.05).ball.h<HOOP.h)
  w.render(g,SWISH+.12)
  assert.ok(w.gym.hoop.net.scale.y>1.25)
  for(const player of g.list()){
    const end=basketball(player,12)
    assert.equal(end.player.x,player.x);assert.equal(end.player.y,player.y)
    assert.equal(end.ball.k,0);assert.equal(end.open,0)
  }
})

test('从 30 席出发，校霸由保镖沿本侧过道护送回原座，均不跨越同学',()=>{
  const {g}=rehearsal()
  for(const p of g.players.values()){
    for(let frame=0;frame<=150;frame++){
      const q=bubblePose(p,frame/30)
      assert.ok(q.y>300&&q.x>=65&&q.x<=835)
    }
    for(const [duration,pose] of [[GIFT_SECONDS.glasses,bossPose],[12,(p,d)=>basketball(p,d).player]]){
      for(let i=0;i<=duration*30;i++){
        const q=pose(p,i/30)
        if(pose===bossPose&&i/30>=DEPART){
          const d=i/30
          const lane=([20,307,593,880])[Math.floor(p.seat%6/2)+p.seat%2]
          const guards=Array.from({length:4},(_,j)=>guardPose(q,d,j))
          if(d<=SEATED)assert.ok(guards.every(r=>r.size>.18))
          if(d>=FAREWELL)assert.ok(guards.every(r=>r.size===0))
          for(const guard of guards){
            assert.ok(guard.x>46*guard.size&&900-guard.x>46*guard.size)
            if(q.cy<1127)assert.ok(Math.abs(guard.x-lane)+46*guard.size<=20)
            if(d>=AT_DESK)assert.ok(Math.abs(guard.y-p.y)<=31)
          }
          if(q.y<1127&&d<AT_DESK)assert.equal(q.x,lane)
          if(d>=AT_DESK){
            assert.equal(q.y,p.y)
            assert.ok(Math.abs(q.x-p.x)<=Math.abs(lane-p.x))
          }
          if(d>=SEATED)assert.equal(q.x,p.x)
          continue
        }
        if(q.front){
          if(pose===bossPose||i/30<LAP_START||i/30>LAP_END){
            assert.ok(Math.abs(q.x-450)+46*q.scale<=84)
            assert.ok(q.y>=1100&&q.y<=1160)
          }else{
            assert.ok(q.x<40||q.x>860||q.y<315||q.y>1050)
            assert.ok(q.x>=46*q.scale&&900-q.x>=46*q.scale)
          }
        }else{
          assert.equal(q.x,p.x);assert.equal(q.y,p.y)
        }
      }
    }
    g.giftFx={kind:'flowers',id:p.key}
    const host=teacherVisit(g,2.1)
    assert.equal(host.x,aisle(p.seat))
    assert.ok(Math.abs(host.y-p.y)<30)
  }
})

test('校霸回座保留墨镜西装，换装后保留墨镜，小熊和特写一致',()=>{
  const {g,w}=rehearsal(),p=g.spots[26]
  const dress=(suit,shades)=>{
    w.render(g,g.time)
    const actor=w.actors.get(p.key)
    assert.equal(actor.tux.glasses.visible,shades)
    assert.equal(actor.tux.jacket.visible,suit)
    assert.equal(actor.r.scale.x,.93)
    assert.equal(actor.r.position.x,p.x-450)
    assert.ok(Math.abs(actor.r.position.z*SN+800-p.y)<.001)
  }
  g.gift(p.name,'墨镜')
  g.tick(GIFT_SECONDS.glasses)
  assert.equal(g.giftFx,null);dress(true,true)
  g.gift(p.name,'热气球');g.tick(4)
  w.render(g,g.time)
  const outfit=w.actors.get(p.key)
  assert.ok(outfit.regalia.cap.visible&&outfit.tux.glasses.visible&&!outfit.tux.jacket.visible)
  g.skipGift()
  assert.ok(g.handle({name:p.name,text:'换装'}))
  dress(false,true)
  assert.ok(w.portrait.tux.glasses.visible&&!w.portrait.tux.jacket.visible)
  g.gift(p.name,'加油鸭')
  g.skipGift();dress(false,true)
})
test('情书先拆信捂脸再全班起哄，动作在座位上完成。没有同桌时留信，不起哄',()=>{
  const {g,w}=rehearsal(),p=g.spots[26],mate=g.buddy(p),other=g.spots[18]
  g.gift(p.name,'爱你呦')
  function play(d){
    w.render(g,d)
    for(const person of g.players.values()){
      const r=w.actors.get(person.key).r
      assert.equal(r.position.x,person.x-450)
      assert.ok(Math.abs(r.position.z*SN+800-person.y)<.001)
    }
    return w.actors.get(mate.key)
  }
  assert.equal(play(2).flush.visible,false)
  const shy=play(5.4)
  assert.ok(shy.flush.visible&&shy.lids.every(a=>a.visible))
  assert.ok(shy.arms.every(a=>a.position.z>15))
  play(7.1)
  assert.ok(w.actors.get(p.key).flush.visible)
  assert.ok(w.actors.get(other.key).arms[0].userData.pads.visible)
  g.giftFx.mate=null
  play(7.1)
  assert.ok(!shy.flush.visible&&!w.actors.get(p.key).flush.visible)
  assert.ok(!w.actors.get(other.key).arms[0].userData.pads.visible)
  g.giftFx=null
  assert.equal(play(11).flush.visible,false)
})

test('校长乘热气球到达、沿左内过道走完五排、合影、回座，礼服可主动换下',async()=>{
  const {principalPose,SHUTTER}=await import('../src/ceremony.mjs')
  const {g,w}=rehearsal(),p=g.spots[20]
  g.gift(p.name,'热气球')
  assert.equal(g.giftFx.kind,'principal')
  let minY=1200,prev=null
  for(let i=0;i<=600;i++){
    const d=i/30,q=principalPose(p,d)
    if(q.front&&q.y<1050){
      minY=Math.min(minY,q.y)
      assert.equal(q.x,307)
      assert.ok(q.scale*46<19)
    }
    if(prev?.front&&q.front)assert.ok(Math.hypot(prev.x-q.x,prev.y-q.y)<20)
    prev=q
  }
  assert.ok(minY<=g.spots[0].y+10)
  w.render(g,3.3)
  assert.ok(w.airship.r.visible)
  assert.ok(Math.abs(w.airship.r.position.x-w.actors.get(p.key).r.position.x)<.001)
  w.render(g,SHUTTER)
  for(const actor of [w.teacher,w.guide])assert.ok(Math.abs(actor.r.rotation.y)<.25)
  const lead=w.actors.get(p.key)
  assert.ok(lead.regalia.cap.visible&&lead.regalia.robe.visible)
  assert.equal(lead.r.position.x,0)
  assert.ok(lead.arms[1].userData.pads.visible)
  g.tick(20);w.render(g,20)
  assert.equal(g.giftFx,null)
  assert.equal(lead.r.position.x,p.x-450)
  assert.ok(lead.regalia.robe.visible&&!lead.hat.visible)
  assert.ok(g.handle({name:p.name,text:'换装'}))
  w.render(g,20)
  assert.equal(w.actors.get(p.key).headmaster,false)
  assert.ok(w.actors.get(p.key).hat.visible)
})

test('天鹅毛先挠痒再露馅，前排罚站整四秒后退场，名牌和逻辑座位不变',async()=>{
  const {prankPose,CAUGHT,STAND,RELEASE}=await import('../src/ceremony.mjs')
  const {g,w}=rehearsal(),p=g.spots[0],t=g.teacher
  const initial=[p.x,p.y,p.seat]
  g.gift(p.name,'天鹅之梦')
  assert.ok(prankPose(p,t,4.2).rub>.9)
  assert.ok(prankPose(p,t,5.6).sneeze>.94)
  assert.equal(RELEASE-STAND,4)
  g.tick(CAUGHT);assert.equal(p.mischief,1)
  for(const d of [STAND,10.8,RELEASE-.01]){
    g.tick(d-g.time);w.render(g,d)
    assert.ok(w.actors.get(p.key).flush.visible)
    assert.equal(w.actors.get(p.key).r.position.x,0)
    assert.deepEqual([p.x,p.y,p.seat],initial)
    assert.equal(g.snapshot().people[0][6],'罚站')
  }
  g.tick(15-g.time);w.render(g,15)
  assert.ok(!w.actors.get(p.key).flush.visible)
  assert.equal(w.actors.get(p.key).r.position.x,p.x-450)
  assert.equal(p.mischief,1)
})
