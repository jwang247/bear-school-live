import * as T from 'three'
import {setFloor} from './projection.mjs'
const {cos,sin,PI}=Math
const gold=0xffc751,cream=0xfff1cc,navy=0x112c4b,red=0xbb1a33

// Build a ribbed envelope from twelve gores. A slightly bulging mid-seam
// and a pinched throat keep the canopy distinct from a spherical balloon.
function gore(){
  const profile=[[0,7],[6,10],[12,16],[18,24],[26,33],[37,40],[48,43],[59,42],[68,38],[76,31],[82,22],[86,12],[87,1]]
  const vertices=[],tris=[],steps=8
  for(let i=0;i<profile.length;i++){
    const [h,r]=profile[i]
    for(let j=0;j<=steps;j++){
      const a=(j/steps-.5)*PI/6,rr=r*(1+.044*sin(PI*j/steps))
      vertices.push(rr*sin(a),h,rr*cos(a))
      if(j<steps&&i+1<profile.length){
        const v=i*(steps+1)+j,u=v+steps+1
        tris.push(v,v+1,u,v+1,u+1,u)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(tris);g.computeVertexNormals();return g
}
export function ceremonyModels({makeNode,part,ball,soft,cyl,box,slab,ring,star,peb}){
  function dress(a){
    const cap=makeNode(a.head,0,28,1,.09,.02,-.045)
    cyl(cap,navy,0,3,0,31,7,27)
    cyl(cap,gold,0,1,0,31.5,1.6,27.6)
    slab(cap,gold,0,10,0,37,2,37,0,PI/4)
    slab(cap,navy,0,12,0,37.6,1.9,37.6,0,PI/4)
    ball(cap,gold,0,15,0,3.6,2,3.6)
    star(cap,gold,0,4,27,6.2,6.2,1.9,0,0,0,'light')
    cyl(cap,gold,22,14,2,1.3,23,1.3,0,0,PI/2)
    const tassel=makeNode(cap,44,14,2)
    cyl(tassel,gold,0,-10,0,1.35,10,1.35)
    ball(tassel,red,0,-20,0,3.7,3.6,3.7)
    for(let i=-2;i<=2;i++)cyl(tassel,gold,i*1.4,-28,0,1.39,6,1.36,0,0,i*.13)
    const robe=makeNode(a.body)
    soft(robe,red,0,31,-18,30,26,11,.2)
    star(robe,gold,0,32,-29,10,10,1,0,PI,0)
    for(let side of [-1,1]){
      soft(robe,gold,side*21,46,2,11.9,5.9,13)
      box(robe,red,side*9,35,20,5.6,14.8,2,0,0,-side*.53)
      box(robe,gold,side*13,35,21,1.3,15.4,1.78,0,0,-side*.53)
      for(let j=0;j<3;j++)peb(robe,gold,side*7.1,19+6*j,22,1.89,1.89,1.8)
    }
    star(robe,gold,0,28,25,7,7,2,0,0,0,'gloss')
    ball(robe,0xdf283b,0,29,28,2.7,2.7,1.44)
    return {cap,robe,tassel}
  }
  function createBalloon(){
    const r=makeNode(),shell=makeNode(r,0,65,0),fabric=gore()
    for(let i=0;i<12;i++){
      const a=i*PI/6,p=makeNode(shell,0,0,0,0,a)
      part(fabric,p,[red,cream,0xda2a39,gold][i%4],0,0,0,1,1,1)
      star(p,i%2?red:gold,0,43,44.6,5.75,5.75,1.5,-.11)
      for(let k=-4;k<=4;k++){
        const b=k*PI/48,y=32+4*(k/4)**2
        const z=39+1.8*(k/4)**2
        peb(p,gold,z*sin(b),y,z*cos(b),1.47,1.47,1.47,0,0,0,'light')
      }
      peb(p,0xffdb6a,0,27.6,36,1.66,3.35,1.66)
    }
    cyl(shell,red,0,1,0,9,2,9);ring(shell,gold,0,2,0,9,.144,PI/2)
    ball(shell,gold,0,87,0,5.8,2,5.8)
    star(shell,gold,0,93,0,6.8,6.8,1.4,0,0,0,'light')
    // Side struts keep the space directly in front of the passenger clear.
    for(const s of [-1,1]){
      cyl(r,0x9d4c21,s*21.8,48,0,1.02,35,1.02,0,0,-.055*s)
      cyl(r,gold,s*21,49,.5,.73,35,.72,0,0,-.055*s,'light')
      ball(r,red,s*20,17,0,5.3,5.3,5.3)
    }
    const basket=makeNode(r,0,7,12,.58)
    cyl(basket,0x9b4825,0,0,0,23,8,14)
    for(let i=0;i<5;i++)ring(basket,i%2?0x984723:0xf3a84b,0,i*3.2-6,0,22,.073,PI/2)
    for(let j=-3;j<=3;j++){
      const b=j*.39
      cyl(basket,0xffd58a,22*sin(b),0,22*cos(b),1.18,7.7,1.18)
    }
    ring(basket,red,0,7,0,22.3,.123,PI/2)
    star(basket,gold,0,1,24,7,7,2,0,0,0,'light')
    return {r,shell}
  }
  function balloon(world,q,d){
    const obj=world.airship??=createBalloon()
    setFloor(obj.r,q.x,q.y,q.h)
    obj.r.rotation.set(-.66,.018*cos(d*3),q.tilt)
    obj.shell.rotation.y=d*.23
    return obj.r
  }
  return {dress,balloon}
}
