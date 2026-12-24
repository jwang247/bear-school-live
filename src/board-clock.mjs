// Use wall time, independent of the classroom speed, tab visibility and host time zone.
const china=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',
  hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'})
let cached
export function beijingTime(epochMs=Date.now()){
  const epochSecond=Math.floor(epochMs/1000)
  if(cached?.epochSecond===epochSecond)return cached
  const text=china.format(epochMs)
  const [h,m,s]=text.split(':').map(Number)
  const minutes=m+s/60
  return cached=Object.freeze({epochSecond,text,hour:(h%12+minutes/60)/12,minute:minutes/60,second:s/60})
}
