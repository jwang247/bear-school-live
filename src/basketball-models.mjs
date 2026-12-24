import * as T from 'three'
import {setFloor} from './projection.mjs'
import {HOOP,HOOP_SCALE,RADIUS,COURT} from './basketball.mjs'
const {sin,cos,PI}=Math,TAU=2*PI
const white=0xfff7dc,navy=0x10314d,blue=0x197ad1,gold=0xffca41,tangerine=0xf45619

// Reuse the classroom's pooled geometry and materials. Build props only on
// the first play. No additional textures, DOM elements or timers are needed.
export function basketballModels({makeNode,soft,box,slab,ring,ball,cyl,star,peb}){
  function kit(a){
    const band=makeNode(a.head,0,12,0,0,0,.035)
    cyl(band,navy,0,1,0,44,7,36.5)
    cyl(band,blue,0,2,0,44.6,5.6,36.9)
    cyl(band,white,0,4,0,44.98,1.25,37.1)
    cyl(band,gold,0,-3,0,45,1.35,37.25)
    const duck=makeNode(band,0,3,37)
    ball(duck,gold,0,0,0,8.2,7.55,4.3)
    for(const s of [-1,1])peb(duck,navy,3.4*s,1,4,1.05,1.4,1)
    ball(duck,tangerine,0,-2.15,4.5,3.86,1.54,1.9)
    // Team colors and number 15 match the gift's denomination.
    const jersey=makeNode(a.body),pieces=[jersey,band]
    for(let i=0;i<2;i++){
      const s=i?1:-1
      box(jersey,white,s*16,35,15.3,2,15.3,2.3,0,0,-s*.11)
      box(jersey,gold,s*18,34,14,1,14.5,2.14,0,0,-s*.11)
      box(jersey,white,s*7,46,19,1.9,9,2,0,0,-s*.86)
      const shoe=makeNode(a.legs[i],0,-16,2)
      soft(shoe,blue,0,0,1,10.7,6.5,14)
      soft(shoe,white,0,-4.3,1,11.2,2.7,14)
      soft(shoe,gold,0,2,10,8,2.7,5.4)
      const wrist=makeNode(a.arms[i],0,-15.6,0)
      cyl(wrist,navy,0,0,0,9.65,3.1,10.1)
      cyl(wrist,gold,0,1.3,0,9.84,1,10.2)
      pieces.push(shoe,wrist)
    }
    const digits=makeNode(jersey,0,30,23.3,-.16),back=makeNode(jersey,0,36,-24,.16,PI)
    for(const [x,y,w,h] of [[-6,0,1.55,7.9],[4,6.5,5,1.44],[-.2,3.5,1.35,3.6],
      [4,0,5.1,1.43],[7.7,-3.45,1.45,3.55],[4,-6.5,5.14,1.43]]){
      slab(digits,white,x,y,0,w,h,.95)
      slab(back,white,x,y,0,w,h,.95)
    }
    return pieces
  }
  function leather(){
    const b=makeNode(),seam=0x51251e
    ball(b,0xff761c,0,0,0,RADIUS,RADIUS,RADIUS,0,0,0,'fur')
    ring(b,seam,0,0,0,RADIUS,.047)
    ring(b,seam,0,0,0,RADIUS,.047,0,PI/2)
    for(let s of [-1,1])ring(b,seam,0,s*RADIUS*.62,0,RADIUS*.79,.058,PI/2)
    return b
  }
  function goal(){
    const r=makeNode(),{x,y}=HOOP
    const h=HOOP.h/HOOP_SCALE,radius=HOOP.r/HOOP_SCALE
    setFloor(r,x,y)
    // Angled to show the inner square, rim and open basket from our camera.
    r.rotation.y=-.95
    const panel=makeNode(r,0,h+28,-65)
    box(panel,navy,0,0,0,76,48,4.3)
    box(panel,0xf4f6f4,0,0,3,72,44,2)
    box(panel,0xa2dded,0,0,5,67,39,1)
    for(let s of [-1,1]){
      box(panel,white,s*30,-6,6,2.55,20,1.85)
      box(panel,white,0,-6+s*20,6,32,2.6,1.85)
      star(panel,gold,s*49,4,8,10,10,3)
      slab(panel,0x275884,0,-31,s*4-13,6,13,12,0,0,s*.25)
    }
    box(r,navy,0,93,-77,8,86,8)
    box(r,0x138780,0,61,-77,14,54,12)
    box(r,gold,0,108,-77,14.7,3,12.4)
    box(r,navy,0,12,-72,41,8,26)
    box(r,0x2e9c97,0,20,-72,33,3.6,20)
    box(r,0xe4481b,0,h,-48,8.5,4.7,12)
    ring(r,0xe33516,0,h,0,radius,.105,PI/2)
    ring(r,0xff8c2a,0,h+2.4,0,radius,.049,PI/2)
    // Braided mesh around an open cylinder. Stretch on the swish.
    const net=makeNode(r,0,h-3,0)
    const up=new T.Vector3(0,1,0)
    function point(i,j){
      const a=(i+j*.5)*TAU/12,R=radius-2.75*j
      return new T.Vector3(R*sin(a),-15*j,R*cos(a))
    }
    for(let i=0;i<12;i++)for(let j=0;j<4;j++)for(let next of [i,i-1]){
      const from=point(i,j),to=point(next,j+1),v=to.clone().sub(from),mid=to.add(from).multiplyScalar(.5)
      const strut=cyl(net,white,...mid.toArray(),1.32,v.length()/2+.72,1.32,0,0,0,'light')
      strut.quaternion.setFromUnitVectors(up,v.normalize())
    }
    ring(net,white,0,-60,0,27,.064,PI/2)
    return {r,net}
  }
  function playCourt(world,frame){
    const {hoop,ball}=world.gym??={hoop:goal(),ball:leather()}
    const {ball:b,open,net}=frame
    const pool=world.dynamic
    if(open>.001){
      hoop.r.scale.setScalar(open*HOOP_SCALE)
      hoop.net.scale.set(1+.12*net,1+.42*net,1+.12*net)
      hoop.net.rotation.z=.13*net
      pool.write(hoop.r)
    }
    if(b.k>.001){
      setFloor(ball,b.x,b.y,b.h)
      ball.scale.setScalar(b.k)
      ball.rotation.set(b.spin*.83,.56+b.spin*.23,b.spin*.6)
      if(!world.canvas||!frame.tracking)pool.write(ball)
      const k=1+Math.min(.62,(b.h-COURT)/400)
      world.shadow(b.x,b.y,25*k*b.k,24*k*b.k,1.5)
    }
  }
  return {kit,playCourt}
}
