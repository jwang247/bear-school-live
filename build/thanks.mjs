// Keep public wording in the executable, never in an editable preference or
// a message from the web view. Build the Mac allowlist from the preview copy.
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {thanksLines} from '../src/thanks-lines.mjs'
import {GIFTS} from '../src/rules.mjs'

assert.deepEqual(Object.keys(thanksLines),GIFTS.map(([gift])=>gift))
const rows=[]
for(const [gift,lines] of Object.entries(thanksLines)){
  assert.equal(lines.length,5)
  assert.equal(new Set(lines).size,5)
  for(const line of lines){
    assert.match(line,/^[一-鿿，！「」]+#[一-鿿，！「」]*！$/u)
    assert.ok(line.includes(gift)&&line.includes('谢')&&Buffer.byteLength(line.replace('#','熊'.repeat(10)))<=80,line)
  }
  rows.push('    '+JSON.stringify(gift)+': '+JSON.stringify(lines))
}
mkdirSync('dist',{recursive:true})
writeFileSync('dist/ThanksLines.swift','// Generated from src/thanks-lines.mjs.\nlet publicThanksLines: [String:[String]] = [\n'+rows.join(',\n')+'\n]\n')
