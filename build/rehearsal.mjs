import fs from 'node:fs'
import {rehearsalPage} from '../src/mock.mjs'
const text='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';script-src \'unsafe-inline\';connect-src \'none\'"><title>互动消息联调</title></head><body><script>('+rehearsalPage.toString()+')(document)</script></body></html>'
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/rehearsal.html',text)
