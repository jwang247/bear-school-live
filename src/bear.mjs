import * as T from 'three'
import {reference} from './landmarks.mjs'

// The front-view silhouette is defined by measured cross-sections. The back,
// cheeks and depth are modeled independently in 3D. No reference image is pasted
// onto a face. All markings follow the surface even in a profile pose.
const cache=new Map()
function geometry(pos,indices){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere()
  return g
}
function curve(points,radius){
  const path=new T.CatmullRomCurve3(points,false,'centripetal')
  return new T.TubeGeometry(path,Math.max(8,points.length*2),radius,7,false)
}
function makeShape(ref,index){
  const radius=43.8,height=radius*ref.ratio,depth=35.1
  const outline=[[1,.001],[.991,.145],[.963,.295],[.92,.426],[.86,.542],[.78,.646],[.68,.734],[.58,.81],...ref.profile,
    [-.864,.826],[-.91,.738],[-.949,.594],[-.98,.381],[-.996,.23],[-1,.001]]
  if(index===1){
    for(let k=1;k<8;k++)outline[k][1]*=.966
  }
  const cross=outline.map(([y,x])=>[y,x,Math.pow(Math.max(.00001,1-Math.abs(y+.027*(1-y*y))**2.28),y<-.3?.32:.485)])
  function interp(y,k){
    let row=1
    while(row<cross.length-1&&cross[row][0]>y)row++
    const [a,b]=[cross[row-1],cross[row]],r=(a[0]-y)/(a[0]-b[0])
    return a[k]+(b[k]-a[k])*Math.min(1,Math.max(0,r))
  }
  function surface(x,y,offset=.6){
    let v=Math.max(-.995,Math.min(.995,y/height)),rx=interp(v,1)*radius,rz=interp(v,2)*depth
    return new T.Vector3(x,y,Math.sqrt(Math.max(.005,1-x*x/(rx*rx)))*rz+offset)
  }
  const pts=[],triangles=[],segments=36
  for(let j=0;j<cross.length;j++){
    let [y,r,z]=cross[j]
    for(let k=0;k<segments;k++){
      const t=k*Math.PI*2/segments
      pts.push(radius*r*Math.sin(t),height*y,z*depth*Math.cos(t))
      if(j+1===cross.length)continue
      const a=j*segments+k,b=j*segments+(k+1)%segments
      triangles.push(a,a+segments,b,b,a+segments,b+segments)
    }
  }
  const skull=geometry(pts,triangles)
  function patch(cx,cy,rx,ry,offset=.72){
    const center=surface(cx,cy,offset)
    const p=[center.x,center.y,center.z],t=[]
    const N=24,R=4
    for(let i=1;i<=R;i++)for(let j=0;j<N;j++){
      let theta=Math.PI*2*j/N,f=i/R
      let pos=surface(cx+rx*Math.cos(theta)*f,cy+ry*Math.sin(theta)*f,offset)
      p.push(pos.x,pos.y,pos.z)
      let a=(i-1)*N+j+1,b=(i-1)*N+(j+1)%N+1
      if(i===1)t.push(0,a,b)
      else t.push(a-N,a,b,b,b-N,a-N)
    }
    return geometry(p,t)
  }
  const ex=ref.eye[0]*radius,ey=ref.eye[1]*height,er=ref.eye[2]*radius
  const mx=ref.mouth[2]*radius,my=ref.mouth[1]*height
  const bx=ref.cheek[0]*radius,by=ref.cheek[1]*height,br=ref.cheek[2]*radius
  const mouth=curve([[-.94,.17],[-.91,-.08],[-.71,-.27],[-.4,-.25],[0,.043],[.4,-.25],[.71,-.27],[.91,-.08],[.94,.17]]
    .map(([x,y])=>surface(x*mx,my+y*mx,.95)),.78)
  const facial=[-1,1].map(s=>{
    let eyes=patch(s*ex,ey,er,er,.9)
    let sparkle=patch(s*ex-.92,ey+1.63,.8,.7,1.09)
    let closed=curve([[-1,.05],[-.65,-.18],[0,-.33],[.65,-.18],[1,.05]].map(([x,y])=>surface(s*ex+x*er,ey+y*er,.95)),.83)
    let blush=patch(s*bx,by,br*.993,br*.992,.69)
    const flush=patch(s*bx,by+1,br*1.21,br*1.1,1.05)
    const marks=[-1,0,1].map(n=>curve([-1,0,1].map(t=>surface(s*bx+3.9*n+1.4*t,by+1+3.2*t,1.7)),.78))
    return {eyes,sparkle,closed,blush,flush,marks}
  })
  return {ref,radius,height,skull,facial,mouth,
    mouthTip:surface(.94*mx,my+.17*mx,.95),
    open:patch(0,my-1.7,3,2.95,.77),tongue:patch(0,my-3.06,2.25,1.27,1.05)}
}
export function bearShape(kind){
  const id=kind===1||kind===4?1:0
  if(!cache.has(id))cache.set(id,makeShape(reference[id],id))
  return cache.get(id)
}
