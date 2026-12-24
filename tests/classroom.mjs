import {SchoolClass} from '../src/engine.mjs'
// Give the real entry path a deterministic seating order. No shortcut to
// insert players into a live class.
export function room(n=0,prefix='同学',seed=26){
  const g=new SchoolClass({demo:false,seed})
  g.pick=list=>list[0]
  for(let i=0;i<n;i++)g.gift(prefix+i,'小心心')
  delete g.pick
  g.tick(16)
  g.lesson()
  g.nextShow=Infinity;g.nextPatrol=Infinity;g.nextAmbient=Infinity;g.idleSpeakAt=Infinity
  g.toGreet.length=0;g.dialog=null
  return g
}
