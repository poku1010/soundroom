'use strict';

// A revised master can use a fresh HTTP cache key without changing the
// canonical URL used by listening history, lyric offsets and play reports.
function playbackURL(v){return v.src||v.url}

// A media element can keep decoding a native audio file even when WebKit
// suspends the page. Expose each song's own clock and played ranges to the UI.
function chapterClock(audio, getGroup) {
 const start=()=>{const g=getGroup();return g?g.starts[g.at]:0}
 return {
  get currentTime(){return Math.max(0,Math.min(this.duration||Infinity,audio.currentTime-start()))},
  get duration(){const g=getGroup();return g?g.lengths[g.at]:audio.duration},
  get played(){
   const g=getGroup(),raw=audio.played
   if(!g||!raw)return raw
   const a=start(),b=a+this.duration,parts=[]
   for(let i=0;i<raw.length;i++){
    const lo=Math.max(a,raw.start(i)),hi=Math.min(b,raw.end(i))
    if(hi>lo)parts.push([lo-a,hi-a])
   }
   return {length:parts.length,start:i=>parts[i][0],end:i=>parts[i][1]}
  },
  get paused(){return audio.paused},
  get ended(){return audio.ended},
  get seeking(){return audio.seeking},
  get playbackRate(){return audio.playbackRate},
  get error(){return audio.error}
 }
}

// Keep memory bounded. A missing later file shortens a group, never reorders it.
async function loadSongs(items,controller,onProgress){
 const data=new Array(items.length)
 let next=0,limit=items.length,ready=0
 async function worker(){
  while(next<limit&&!controller.signal.aborted){
   const i=next++
   try{
    const response=await fetch(playbackURL(items[i]),{signal:controller.signal,mode:'same-origin',cache:'force-cache'})
    if(response.status!==200||Number(response.headers.get('Content-Length'))>5000000)throw Error('Unavailable')
    const bytes=new Uint8Array(await response.arrayBuffer())
    if(bytes.length<1000||bytes.length>5000000||String.fromCharCode(...bytes.subarray(4,8))!=='ftyp')throw Error('Not M4A')
    data[i]=bytes
    onProgress?.(++ready,items.length)
   }catch{
    limit=Math.min(limit,i)
   }
  }
 }
 await Promise.all(Array.from({length:Math.min(items.length,4)},worker))
 if(controller.signal.aborted||!limit)return null
 let result
 if(limit>1){
  try{result=window.joinSoundroom(data.slice(0,limit))}catch{limit=1}
 }
 if(!result){limit=1;result={blob:new Blob([data[0]],{type:'audio/mp4'}),starts:[0]}}
 const used=items.slice(0,limit)
 return {...result,at:0,ids:used.map(v=>v.id),lengths:used.map(v=>v.len)}
}
