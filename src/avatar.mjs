// Only the selected list image is ever inspected. Regions are normalized, with
// origin at the upper left, just like the OCR word boxes. No profile requests.
// The stage only accepts thumbnails created by the local 64-pixel cropper.
// Check the JPEG dimensions before passing a data URI to the image decoder.
export function validAvatar(s){
  if(typeof s!=='string'||s.length>12800||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(s))return false
  let data
  try{data=atob(s.slice(23))}catch{return false}
  if(!data.endsWith('\xff\xd9'))return false
  const u16=i=>data.charCodeAt(i)*256+data.charCodeAt(i+1)
  let frame=false
  for(let p=2;p+4<data.length;){
    if(data.charCodeAt(p)!==255)return false
    const marker=data.charCodeAt(p+1),n=u16(p+2)
    if(n<2||p+2+n>data.length-2)return false
    if([192,193,194].includes(marker)){
      if(frame||n<8||u16(p+5)!==64||u16(p+7)!==64)return false
      frame=true
    }
    if(marker===218)return frame&&p+2+n<data.length-2
    p+=2+n
  }
  return false
}
const dimensions=(w,h)=>Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0
const raster=img=>img&&dimensions(img.width,img.height)&&img.data?.length===4*img.width*img.height
const spokes=Array.from({length:20},(_,i)=>[Math.cos(i*Math.PI/10),Math.sin(i*Math.PI/10)])
function strength(img,cx,cy,r){
  const {data:d,width:w,height:h}=img
  if(cx-r*1.17<0||cx+r*1.17>=w||cy-r*1.17<0||cy+r*1.17>=h)return -1
  const pixel=(x,y,f)=>4*(Math.floor(cy+y*r*f)*w+Math.floor(cx+x*r*f))
  const diff=(a,b)=>Math.max(Math.abs(d[a]-d[b]),Math.abs(d[a+1]-d[b+1]),Math.abs(d[a+2]-d[b+2]))
  // A circle has a continuous boundary with a relatively uniform background.
  // Isolated letters, badges, empty margins and horizontal rules should fail.
  let hits=0,base=0,edge=0,background=0
  const ref=pixel(-1,0,1.16)
  for(const [x,y] of spokes){
    const outside=pixel(x,y,1.14),inside=pixel(x,y,.86)
    const delta=diff(outside,inside)
    if(delta>32)hits++
    if(diff(ref,outside)<30)background++
    base+=Math.min(80,delta)
    edge+=Math.min(70,diff(pixel(x,y,.94),pixel(x,y,1.06)))
  }
  if(hits<14||background<15)return -1
  // The four corners of the bounding square lie outside a circular profile.
  // This keeps a bright rectangular level badge from looking like an avatar.
  let corners=0,axes=0
  for(const x of [-1,1])for(const y of [-1,1]){
    if(diff(ref,pixel(x,y,.82))<30)corners++
  }
  for(const side of [-1,1]){
    if(diff(ref,pixel(side,0,.91))>24)axes++
    if(diff(ref,pixel(0,side,.91))>24)axes++
  }
  if(corners<3||axes<3)return -1
  // A written character has background showing through most of its interior.
  // Require a solid patch and some clean space before the sender text.
  let fill=0,total=0
  for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
    if(x*x+y*y>19)continue
    if(diff(ref,pixel(x,y,.2))>24)fill++
    total++
  }
  if(fill/total<.76)return -1
  return hits*2+background+(base+1.5*edge)/20
}

// Tesseract can read a round portrait as the first Chinese character of a
// nickname. Suppress only isolated circles on the left of the OCR buffer.
// The original colored frame is left intact for the preview and avatar crop.
export function portraitMasks(img){
  if(!raster(img))return []
  const {data:d,width:w,height:h}=img,out=[]
  const minD=Math.max(14,Math.floor(w*.033)),maxD=Math.floor(w*.16)
  const step=Math.max(2,Math.floor(minD*.16)),end=Math.floor(w*.265)
  const diff=(a,b)=>Math.max(Math.abs(d[a]-d[b]),Math.abs(d[a+1]-d[b+1]),Math.abs(d[a+2]-d[b+2]))
  for(let y=step;y<h-step;y+=step){
    const p=y*w*4
    // Use the most common color in the margin and the spaces between words.
    const samples=[]
    for(let j=0;j<17;j++){
      const x=Math.round(w*(.027+j*.0193))
      samples.push(p+4*x)
    }
    let bg=samples[0],hits=0
    for(let j of samples){
      const n=samples.reduce((sum,i)=>sum+(diff(i,j)<17?1:0),0)
      if(n>hits){hits=n;bg=j}
    }
    if(hits<5)continue
    let first=-1,last=-1
    for(let x=0;x<=end;x++){
      if(x<end&&diff(4*x+p,bg)>30){
        if(first<0)first=x
        last=x
        continue
      }
      if(first<0||x-last<=2)continue
      const diam=last-first+1
      if(first>=w*.01&&first<w*.15&&diam>=minD&&diam<=maxD){
        const cx=(first+last+1)/2,r=diam/2
        let best=0,match=null
        for(let offset of [0,-step/2,step/2])for(let f of [1,.95,1.05]){
          const cy=y+offset,rad=r*f
          const score=strength(img,cx,cy,rad)
          if(score>best){best=score;match={cx,cy,rad,score}}
        }
        // The margin immediately to the left and the gap to the next word
        // must be empty. This keeps e.g. 雨 and 鹿 inside Chinese nicknames.
        if(best>175){
          let ink=0,pixels=0
          for(let yy=-.68;yy<=.69;yy+=.16)for(let xx=-1.82;xx<=-1.18;xx+=.1){
            const u=Math.floor(cx+xx*r),v=Math.floor(match.cy+yy*r)
            if(u<=w*.022||v<0||v>=h)continue
            pixels++;if(diff(4*(u+v*w),bg)>31)ink++
          }
          if(pixels&&ink>pixels*.075)best=0
        }
        if(best>175){
          const old=out.find(m=>Math.hypot(m.cx-cx,m.cy-y)<r)
          if(!old)out.push(match)
          else if(old.score<best)Object.assign(old,match)
        }
      }
      first=last=-1
    }
  }
  return out
}
// A manual calibration stores only geometry, never the sample pixels.
export function avatarColumn(box,events,w,h){
  if(!dimensions(w,h)||!box||!Array.isArray(events))return null
  const {x,y,d}=box
  if(![x,y,d].every(Number.isFinite)||d<12||d>w*.2||x<0||x+d>w*.33||y<0||y+d>h)return null
  const mid=(y+d/2)/h
  const row=events.filter(e=>e?.source==='gift'&&Number.isFinite(e.mid)&&Math.abs(e.mid-mid)*h<=d*.48).sort((a,b)=>Math.abs(a.mid-mid)-Math.abs(b.mid-mid))[0]
  if(!row||!Number.isFinite(row.left)||row.left>1||x+d>row.left*w+2)return null
  return {x:x/w,d:d/w,dy:(mid-row.mid)*h/w}
}
// A uniform button or a round dot should not become a user's portrait. Test
// inside the circle only so the surrounding background cannot create contrast.
function hasDetail(img,box){
  const {x,y,d}=box
  let lo=[255,255,255],hi=[0,0,0]
  for(let v=1;v<10;v++)for(let u=1;u<10;u++){
    if((v-5)**2+(u-5)**2>16)continue
    const p=4*(Math.floor(y+d*v/10)*img.width+Math.floor(x+d*u/10))
    for(let c=0;c<3;c++){
      const value=img.data[p+c]
      lo[c]=Math.min(lo[c],value);hi[c]=Math.max(hi[c],value)
      if(hi[c]-lo[c]>=22)return true
    }
  }
  return false
}
export function locateAvatar(img,row,regions,column=null){
  if(!raster(img)||row?.source!=='gift'||!regions)return null
  if(![row.h,row.left,row.mid,regions.top,regions.split].every(Number.isFinite)||
      row.h<=0||row.left<=0||row.left>1||regions.top<0||regions.split>1||
      row.mid<regions.top||row.mid>=regions.split)return null
  const {width:w,height:h}=img,top=regions.top*h,bottom=regions.split*h
  const cy=row.mid*h,th=row.h*h,end=Math.min(row.left*w-1,w*.33)
  if(column){
    if(![column.x,column.d,column.dy].every(Number.isFinite))return null
    const x=column.x*w,d=column.d*w,y=cy+column.dy*w-d/2
    if(!(d>=12&&d<=w*.2&&y>=top&&y+d<=bottom&&x>=0&&x+d<=end+3&&Math.abs(column.dy*w)<=d*.5))return null
    // Allow square or low-contrast avatars after calibration. Reject blank rows.
    return hasDetail(img,{x,y,d})?{x,y,d}:null
  }
  let best=null,score=0
  const minR=Math.max(6,th*.47),maxR=Math.min(w*.085,th*1.32,end/2)
  // Restrict the search to the left of the recognized sender on this row.
  for(let r=minR;r<=maxR;r+=Math.max(1,r*.08)){
    const step=Math.max(1,r*.105)
    for(let y=cy-th*.27;y<=cy+th*.27+.01;y+=step){
      if(y-r<top||y+r>bottom)continue
      for(let x=end-r;x>=Math.max(r,end-r-th*3);x-=step){
        const f=strength(img,x,y,r)-Math.abs(cy-y)*.4+r*.4
        if(f>score){score=f;best={x:x-r,y:y-r,d:r*2}}
      }
    }
  }
  return score>150&&hasDetail(img,best)?best:null
}
export function encodeAvatar(image,box){
  if(!image||!box||!dimensions(image.width,image.height))return ''
  const {x,y,d}=box
  if(![x,y,d].every(Number.isFinite)||x<0||y<0||d<12||x+d>image.width||y+d>image.height)return ''
  // Remove corners before sending the tiny JPEG to the other local window.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64
  const c=canvas.getContext('2d')
  c.fillStyle='#fff1d0';c.fillRect(0,0,64,64)
  c.beginPath();c.arc(32,32,32,0,Math.PI*2);c.clip()
  c.imageSmoothingQuality='high';c.drawImage(image,x,y,d,d,0,0,64,64)
  const value=canvas.toDataURL('image/jpeg',.9)
  return validAvatar(value)?value:''
}
