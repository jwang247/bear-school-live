import test from 'node:test'
import assert from 'node:assert/strict'
import {initialCrop,rectangle,validCrop,bounds} from '../src/crop.mjs'

test('单窗口自动选择布局，强制全窗和手动模式不走右下角裁切',()=>{
  const companion=initialCrop('auto',2560,1440)
  assert.equal(companion.kind,'wide')
  assert.deepEqual(bounds(2560,1440,companion.box),{x:1980,y:639,w:541,h:765})
  assert.equal(initialCrop('auto',840,1440).kind,'pop')
  assert.equal(initialCrop('pop',1600,800).kind,'pop')
  assert.equal(initialCrop('wide',1400,1300).kind,'wide')
  assert.equal(initialCrop('manual',840,1440).box,null)
})
test('框选逆向拖动、边界裁切、重复拖动和分辨率翻倍',()=>{
  const a={x:.75,y:.9},b={x:.25,y:.1}
  assert.deepEqual(rectangle(a,b),rectangle(b,a))
  let box=rectangle(a,b)
  assert.ok(validCrop(box));assert.deepEqual(bounds(1000,500,box),{x:250,y:50,w:500,h:400})
  assert.deepEqual(bounds(2000,1000,box),{x:500,y:100,w:1000,h:800})
  assert.deepEqual(rectangle({x:1.4,y:1.6},{x:-.4,y:-.3}),{x:0,y:0,w:1,h:1})
  for(let bad of [null,{},rectangle(a,a),{...box,y:-1},{...box,w:1},{...box,x:NaN},{...box,h:Infinity}])assert.equal(validCrop(bad),false)
})
