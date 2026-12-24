import * as T from 'three'
import {SN} from './projection.mjs'

const rise=244,reach=520,height=82,targetHeight=54
const tilt=Math.atan2(rise,reach)
const look=q=>q.heading+.36
// Project a point on the floor into the 336 x 224 gift inset, using the
// same view as the 3D pass so contact shadows survive the bends.
export function insetFloor(q,x,y){
  const angle=look(q),cs=Math.cos(angle),sn=Math.sin(angle)
  const dx=(x-q.x)/q.scale,dz=(y-q.y)/(SN*q.scale),k=112/height
  return {x:168+(dx*cs-dz*sn)*k,
    y:112+(targetHeight*Math.cos(tilt)+(dx*sn+dz*cs)*Math.sin(tilt))*k}
}

// The small broadcast camera views the very same rig and ball, independently
// of the classroom camera. A crop of the wide shot would run out of image
// at both side walls. Use only the strip hidden beneath the control cards.
export class LapCamera {
  constructor(Pool){
    const scene=this.scene=new T.Scene()
    this.units=new Pool(scene,true)
    this.cam=new T.OrthographicCamera(-1.5*height,1.5*height,height,-height,1,1400)
    this.key=new T.DirectionalLight(0xfff4dc,1.82)
    this.fill=new T.DirectionalLight(0xcce5ff,1.05)
    scene.add(new T.HemisphereLight(0xfffcff,0xffe5dc,1.96),this.key,this.fill)
    this.target=new T.Vector3()
  }
  render(renderer,stage,actor,companions,q,width,height){
    const {units,cam,target}=this
    units.begin();units.write(actor)
    for(const rig of companions)units.write(rig)
    units.finish()
    // The foreground bookcase, tree, and teachers share the narrow front
    // margin. Keep the runner in front of these props as he passes.
    this.key.position.set(-710,1510,453)
    this.fill.position.set(400,440,-720)
    const auto=renderer.autoClear
    renderer.autoClear=false
    try{
      renderer.clearDepth()
      renderer.render(this.scene,stage)
    }finally{renderer.autoClear=auto}
    if(!q)return
    const yaw=look(q),cs=Math.cos(yaw),sn=Math.sin(yaw)
    target.set(q.x-450,targetHeight*q.scale,(q.y-800)/SN)
    cam.position.set(sn*reach,rise,cs*reach).add(target)
    cam.lookAt(target);cam.zoom=1/q.scale;cam.updateProjectionMatrix()
    this.key.position.set(-.65*cs+.72*sn,1.4,.65*sn+.72*cs)
    this.fill.position.set(.6*cs-sn,.45,-.6*sn-cs)
    const w=Math.round(width*.4),h=Math.round(height*.15)
    renderer.setViewport(0,0,w,h)
    renderer.setScissor(0,0,w,h)
    renderer.setScissorTest(true)
    try{renderer.render(this.scene,cam)}
    finally{
      renderer.setScissorTest(false)
      renderer.setViewport(0,0,width,height)
    }
  }
}
