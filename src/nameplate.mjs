// Logical canvas pixels. Never cut a string or derive identity from a label.
// Keep just the current player's measurements. A guest can change their name.
const metrics = new WeakMap()
export function measureID(ctx, p) {
  let m = metrics.get(p)
  if (!m || m.text !== p.name || m.font !== ctx.font) {
    const b = ctx.measureText(p.name)
    const left = Math.max(0, b.actualBoundingBoxLeft || 0)
    const width = left + Math.max(b.width, b.actualBoundingBoxRight || 0)
    m = {font:ctx.font, text:p.name, left, width}
    metrics.set(p,m)
  }
  return m
}

// Width includes the original paper, never the next desk. Give the
// decorative badge's space to the ID before considering movement.
export function placeID(textWidth, paperWidth, elapsed, still=false, size=23) {
  const pad = 5*size/23
  const start = 29*size/23
  const badge = textWidth <= (paperWidth-start-pad)*1.08
  const inset = badge ? start : pad
  const space = paperWidth-inset-pad
  const fits = textWidth <= space * 1.5
  const scale = fits || still ? Math.min(1,space/Math.max(1,textWidth)) : .86
  const span = textWidth * scale
  const excess = Math.max(0, span-space)
  if (excess < .01) return {badge, inset, space, scale, x:(space-span)/2, travel:0}
  // One simulation clock, no new timers, including when paused or occluded.
  const hold=1.15, travel=Math.min(8,Math.max(1,excess/34))
  const cycle=Math.max(0,elapsed)%(2*(hold+travel))
  const progress=Math.min(1,Math.max(0,Math.min(cycle-hold,2*(hold+travel)-cycle)/travel))
  return {badge,inset,space,scale,x:-excess*progress,travel}
}

export function drawID(ctx,p,x,y,width,elapsed,still=false,size=23) {
  ctx.save()
  ctx.textAlign='left'
  ctx.textBaseline='middle'
  const m=measureID(ctx,p), a=placeID(m.width,width,elapsed,still,size)
  const left=x-width/2+a.inset
  ctx.beginPath()
  ctx.rect(left-1,y-size*.59,a.space+2,size*1.18)
  ctx.clip()
  ctx.translate(left+a.x,y)
  ctx.scale(a.scale,1)
  ctx.fillText(m.text,m.left,0)
  ctx.restore()
  return a.badge
}
