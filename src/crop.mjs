// Fractions of the single selected window. Coordinates start in the top left.
const unit=n=>Math.max(0,Math.min(1,n))
export function rectangle(a,b){
  const x=unit(Math.min(a.x,b.x)),y=unit(Math.min(a.y,b.y))
  const right=unit(Math.max(a.x,b.x)),bottom=unit(Math.max(a.y,b.y))
  return {x,y,w:right-x,h:bottom-y}
}
export function validCrop(box){
  if(!box)return false
  const {x,y,w,h}=box
  return [x,y,w,h].every(Number.isFinite)&&x>=0&&y>=0&&w>=.04&&h>=.07&&x+w<=1.000001&&y+h<=1.000001
}
export function initialCrop(mode,w,h){
  if(mode==='manual')return {kind:'manual',label:'等待框选',box:null}
  if(mode==='wide'||mode!=='pop'&&w/h>1.2)return {kind:'wide',label:'主窗口右下角',box:{x:.7735,y:.4444,w:.211,h:.53}}
  return {kind:'pop',label:'互动小窗',box:{x:0,y:0,w:1,h:1}}
}
export function bounds(w,h,r){
  const x=Math.max(0,Math.floor(w*r.x)),y=Math.max(0,Math.floor(h*r.y))
  return {x,y,w:Math.min(w,Math.ceil(w*(r.x+r.w)))-x,h:Math.min(h,Math.ceil(h*(r.y+r.h)))-y}
}
