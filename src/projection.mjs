// Fixed orthographic camera. A point at physical height h appears h*CS
// above its ground contact on the 900 × 1600 portrait stage.
export const ELEV=.688, SN=Math.sin(ELEV), CS=Math.cos(ELEV)
export function setFloor(o,x,y,h=0){o.position.set(x-450,h,(y-800)/SN)}
