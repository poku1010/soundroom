'use strict';
// No browser, network or app code changes. Exercise the shipped scripts in order.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const root = path.resolve(__dirname,'../docs')
const pagesBase = new URL('https://artist.github.io/soundroom/')
const workerURL = 'https://soundroom.example.workers.dev/api/listens'
const html = fs.readFileSync(path.join(root,'index.html'),'utf8')
function localFile(resource, base=pagesBase) {
  const u=new URL(resource,base)
  assert.equal(u.origin,pagesBase.origin,resource)
  assert.ok(u.pathname.startsWith(pagesBase.pathname),'asset outside project '+u.href)
  const name=decodeURIComponent(u.pathname.slice(pagesBase.pathname.length))
  const file=path.resolve(root,name)
  assert.ok(file.startsWith(root+path.sep),'invalid asset path '+resource)
  assert.ok(fs.statSync(file).size>0,'empty asset '+resource)
  return file
}
const scripts = [...html.matchAll(/<script\b[^>]*src=["']([^"']+)["']/gi)]
  .map(([,src])=>{
    const file=localFile(src),filename=path.basename(file)
    return {filename,code:new vm.Script(fs.readFileSync(file,'utf8'), {filename})}
  })

class Element {
  constructor(id){
    const classes = new Set()
    Object.assign(this,{id,hidden:false,listeners:{},innerHTML:'',textContent:'',dataset:{},
      style:{setProperty(){},removeProperty(){}},attributes:{},clientHeight:560,offsetTop:50,offsetHeight:65,
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),
        toggle:(k,b)=>{const on=b??!classes.has(k);if(on)classes.add(k);else classes.delete(k);return on}}})
  }
  setAttribute(k,v){this.attributes[k]=v}
  removeAttribute(k){delete this.attributes[k]}
  addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}
  removeEventListener(k,fn){this.listeners[k]=(this.listeners[k]||[]).filter(f=>f!==fn)}
  emit(type,event={}){for(const f of this.listeners[type]||[]) f({type,target:this,currentTarget:this,...event})}
  querySelectorAll(){return []}
  querySelector(){return null}
  matches(){return false}
  getBoundingClientRect(){return {top:0,bottom:40,width:40,height:40}}
  scrollTo(opts){this.scrollCalls=(this.scrollCalls||0)+1;this.lastScroll=opts;this.scrollTop=opts?.top||0}
  scrollIntoView(){}
  append(){}
  appendChild(){}
  insertAdjacentHTML(){}
  remove(){}
}

const cache=new Map()
function setup(pre={},album='n01',phone=false,analytics=null,privacy={},endpoint=analytics?workerURL:''){
  let now=1750000000000, pending=[], ranges=[], loaded='', t=0, count=0
  class Clock extends Date {constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
  const nodes=new Map(), get=id=>{if(!nodes.has(id))nodes.set(id,new Element(id));return nodes.get(id)}
  const storage={getItem(k){return this[k]??null},setItem(k,v){this[k]=String(v)},removeItem(k){delete this[k]}}
  for (const [k,v] of Object.entries(pre))storage['sr3.'+k]=k==='sharing'?v:JSON.stringify(v)
  const controls={}
  const blobs=new Map(), requests=[], blocked=new Set(), messages=[]
  let serial=0, frameId=0
  const frames=new Map()
  class OfflineBlob extends Blob {
    constructor(parts,opts){
      super(parts,opts)
      if(opts?.type!=='audio/mp4')return
      const meta=Buffer.from(parts.length===1?parts[0]:parts[1])
      const at=meta.indexOf('mvhd')
      this.len=meta.readUInt32BE(at+20)/meta.readUInt32BE(at+16)
    }
  }
  class OfflineURL extends URL {
    static createObjectURL(blob){
      const url='blob:offline-'+ ++serial
      blobs.set(url, blob.name||blob)
      return url
    }
    static revokeObjectURL(url){blobs.delete(url)}
  }
  const window=new Element('window')
  const document=Object.assign(get('document'), {getElementById:get,body:get('body'),documentElement:get('html'),head:get('head'),
    visibilityState:'visible',createElement:name=>get('tmp-'+name)})
  const location=new URL('?album='+album,pagesBase)
  const metrics=(url,opts={},beacon=false)=>{
    const target=new URL(url,location)
    const request={origin:target.origin,path:target.pathname+target.search,method:opts.method||'GET',body:opts.body,beacon,opts,now}
    messages.push(request)
    assert.equal(target.origin+target.pathname,workerURL,'wrong analytics endpoint')
    assert.notEqual(opts.mode,'same-origin','cross-origin fetch blocked')
    assert.equal(opts.credentials,'omit')
    if(analytics)return analytics(request)
    return new Response('{}',{status:200,headers:{'Content-Type':'application/json'}})
  }
  const ctx=vm.createContext(Object.assign(window,{window,document,location,history:{replaceState(_state,_title,url){location.href=new URL(url,location).href}},
    navigator:{onLine:true,...privacy,sendBeacon:(url,body)=>{metrics(url,{method:'POST',body},true);return true},mediaSession:{setActionHandler:(a,b)=>controls[a]=b,setPositionState(){}}},
    crypto:require('node:crypto').webcrypto,Blob:OfflineBlob,TextEncoder,TextDecoder,Headers,Response,
    sessionStorage:{...storage},fetch:async(url,opts)=>metrics(url,opts),
    MediaMetadata:class {constructor(v){Object.assign(this,v)}},localStorage:storage,URL:OfflineURL,URLSearchParams,
    setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},matchMedia:()=>({matches:true}),
    requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId},cancelAnimationFrame:id=>frames.delete(id),innerWidth:390,innerHeight:780,
    performance:{now:()=>now},Date:Clock,console}))
  const run=src=>vm.runInContext(src,ctx)
  const audio=Object.assign(get('audio'),{paused:true,ended:false,seeking:false,volume:1,muted:false,playbackRate:1,
    currentSrc:'',readyState:0,networkState:0,error:null,duration:NaN,
    played:{get length(){return ranges.length},start:i=>ranges[i][0],end:i=>ranges[i][1]},
    load(){},play(){
      if(this.ended){t=0;this.ended=false}
      if(this.paused){
        this.paused=false;count++
        pending.push(()=>{if(!this.paused){this.emit('play');this.emit('playing')}})
      }
      return Promise.resolve()
    },
    pause(){if(!this.paused){this.paused=true;this.emit('pause')}}
  })
  Object.defineProperties(audio,{
    src:{get:()=>loaded,set(url){
      t=0;loaded=url;ranges=[];pending=[];this.paused=true;this.ended=false;this.seeking=false
      this.error=null;this.currentSrc=new URL(url,location).href;this.readyState=0;this.duration=NaN
      const ver=blobs.get(url)?.len?blobs.get(url):ctx.SONGS.flatMap(s=>s.versions).find(v=>new URL(v.src||v.url,location).href===new URL(blobs.get(url)||url,location).href)
      assert.ok(ver,'known source '+url)
      pending.push(()=>{this.duration=ver.len;this.readyState=4;for(const e of ['durationchange','loadedmetadata','canplay'])this.emit(e)})
    }},
    currentTime:{get:()=>t,set(v){
      t=v;this.ended=false;this.seeking=true
      pending.push(()=>{this.emit('seeking');this.seeking=false;this.emit('timeupdate');this.emit('seeked')})
    }}
  })
  if(phone){
    audio.seekable={length:1,start:()=>0,end:()=>audio.duration}
    ctx.navigator.maxTouchPoints=5
    ctx.Blob=OfflineBlob;ctx.AbortController=AbortController
    ctx.fetch=async(url,opts={})=>{
      if(!/^audio\/[\w-]+\.m4a(?:\?v=[\w-]+)?$/.test(url))return metrics(url,opts)
      if(opts.signal?.aborted||blocked.has(url))throw Error('unavailable')
      requests.push(url)
      if(!cache.has(url))cache.set(url,fs.readFileSync(localFile(url,location)))
      const bytes=cache.get(url)
      return {status:200,headers:{get:()=>bytes.length},arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)}
    }
  }
  for(const {code,filename} of scripts){
    code.runInContext(ctx,{timeout:1000})
    // Supply a mock endpoint only after the shipped configuration is evaluated.
    if(filename==='config.js')ctx.SR_STATS_URL=endpoint
  }
  function flush(){let n=0;while(pending.length){if(++n>1000)throw Error('Event loop');pending.shift()(now)}}
  function frame(){now+=16.67;const ids=Array.from(frames.keys());for(const i of ids){const fn=frames.get(i);frames.delete(i);if(fn)fn(now)}flush()}
  function act(...a){run('act(...'+JSON.stringify(a)+')');flush()}
  function playFor(sec,missEnd=false){
    flush()
    const file=loaded
    while(sec>1e-6&&!audio.ended&&loaded===file&&!audio.paused){
      const dt=Math.min(sec,.5,audio.duration-t)
      now+=dt*1000;sec-=dt
      if(ranges.at(-1)?.[1]===t)ranges.at(-1)[1]+=dt
      else ranges.push([t,t+dt])
      t+=dt
      if(t>=audio.duration-1e-6){
        audio.ended=true;audio.paused=true
        audio.emit('timeupdate')
        if(file===loaded&&audio.ended)audio.emit('pause')
        if(!missEnd&&file===loaded&&audio.ended)audio.emit('ended')
        break
      }
      audio.emit('timeupdate');flush()
    }
    flush()
  }
  function visibility(hidden){document.hidden=hidden;document.visibilityState=hidden?'hidden':'visible';document.emit('visibilitychange');flush()}
  flush()
  async function settle(){await new Promise(resolve=>setImmediate(resolve));flush()}
  function jump(to,notify=true){
    assert.ok(!audio.paused&&to>t&&to<=audio.duration)
    if(ranges.at(-1)?.[1]===t)ranges.at(-1)[1]=to
    else ranges.push([t,to])
    now+=(to-t)*1000;t=to
    if(t>=audio.duration)audio.ended=audio.paused=true
    if(notify){audio.emit('timeupdate');flush()}
  }
  return {get,run,controls,audio,window,act,flush,visibility,storage,playFor,blobs,requests,blocked,jump,settle,messages,elapse:ms=>now+=ms,frame,frames,
    read:key=>JSON.parse(storage['sr3.'+key]??'null'),logs:()=>JSON.parse(storage['sr3.listens']||'[]'),
    current:()=>run('current'),finish:miss=>playFor(300,miss),count:()=>count}
}

test('album playback starts by gesture, auto-advances then wraps after last song',()=>{
  const p=setup()
  assert.equal(p.count(),0);p.act('allplay')
  assert.equal(p.run('queue.length'),9)
  for(let i=1;i<=9;i++){
    assert.equal(p.current(),'nn0'+i)
    assert.equal(p.audio.paused,false)
    p.finish()
  }
  assert.equal(p.current(),'nn01');assert.equal(p.count(),10)
  assert.equal(p.logs().filter(l=>l.done).length,9)
})
test('manual pause remains paused on visibility change, Media Session can resume or skip',()=>{
  const p=setup()
  p.act('allplay');p.playFor(6);p.act('play')
  p.visibility(true);p.visibility(false);p.window.emit('pageshow');p.flush()
  assert.equal(p.audio.paused,true);assert.equal(p.count(),1)
  p.controls.play();p.flush();assert.equal(p.audio.paused,false)
  p.controls.seekto({seekTime:13});p.flush();assert.equal(p.audio.currentTime,13)
  p.controls.nexttrack();p.flush();assert.equal(p.current(),'nn02')
  p.controls.previoustrack();p.flush();assert.equal(p.current(),'nn01')
  p.controls.pause();p.flush();assert.equal(p.audio.paused,true)
})
test('repeat all -> repeat one -> off (saved), no-repeat stops at end',()=>{
  const p=setup()
  p.act('song','nn09');p.act('repeat')
  assert.equal(p.read('repeat'),2)
  p.finish()
  assert.equal(p.current(),'nn09');assert.equal(p.audio.paused,false)
  p.act('repeat');assert.equal(p.read('repeat'),0);p.finish()
  assert.equal(p.current(),'nn09');assert.equal(p.audio.paused,true)
  const q=setup({repeat:0});q.act('song','nn09');q.finish()
  assert.equal(q.audio.paused,true);assert.equal(q.count(),1)
})
test('sampler continues, then full playback starts at zero without crediting previews',()=>{
  const p=setup()
  p.act('sample');p.playFor(15)
  assert.equal(p.current(),'nn02');assert.ok(p.audio.currentTime>0)
  p.act('complete',p.current());assert.equal(p.audio.currentTime,0);p.finish()
  assert.equal(p.current(),'nn03')
  assert.deepEqual(p.logs().filter(l=>l.done).map(l=>l.id),['nn02'])
})
test('jumping to the last seconds or hearing the same half twice is not a full listen',()=>{
  const p=setup()
  p.act('allplay');p.playFor(5);p.controls.seekto({seekTime:p.audio.duration-2});p.flush();p.finish()
  p.playFor(45);p.controls.seekto({seekTime:0});p.flush();p.playFor(45)
  p.controls.seekto({seekTime:p.audio.duration-1});p.flush();p.finish()
  assert.equal(p.current(),'nn03')
  for(const id of ['nn01','nn02'])assert.equal(p.logs().find(l=>l.id===id)?.done,false,id)
})
test('pause, resume, progress, natural end and switching version log correctly',()=>{
  const p=setup()
  p.act('allplay');p.playFor(13);p.act('play')
  assert.ok(Math.abs(p.logs()[0]?.pos-13)<.1)
  p.act('play');p.playFor(2);p.audio.emit('playing');p.finish()
  assert.equal(p.logs().filter(l=>l.id==='nn01').length,1)
  assert.equal(p.logs().find(l=>l.id==='nn01').done,true)
  p.act('pick','door','0');p.playFor(11);p.act('pick','door','1');p.finish()
  const door=p.logs().filter(l=>l.id==='door')
  assert.ok(door.some(l=>l.url===p.run("byId.door.versions[0].url")&&!l.done))
  assert.ok(!door.some(l=>l.done))
})
test('clear removes playback history without removing favorites or repopulating on timeupdate',()=>{
  const p=setup({history:['door'],fav:['nn04']})
  p.act('allplay');p.playFor(10);p.act('nav','history');p.act('clearhist');p.act('confirmclear')
  p.playFor(10);p.window.emit('pagehide')
  assert.deepEqual(p.read('history'),[]);assert.deepEqual(p.logs(),[]);assert.deepEqual(p.read('fav'),['nn04'])
})
test('history UI preserves legacy entries and resumes the saved position from a new page',()=>{
  const p=setup({history:['door']})
  p.act('allplay');p.playFor(35);p.act('play')
  const q=setup({listens:p.logs(),history:p.read('history'),repeat:0})
  q.act('nav','history')
  assert.match(q.get('collection').innerHTML,/進度未知/)
  assert.match(q.get('collection').innerHTML,/續播/)
  q.act('historyMode','partial');assert.doesNotMatch(q.get('collection').innerHTML,/進度未知/)
  q.act('replay','nn01','0')
  assert.ok(Math.abs(q.audio.currentTime-35)<.5)
  q.finish();q.act('historyMode','done')
  assert.match(q.get('collection').innerHTML,/已完播/)
  assert.equal(q.logs().filter(l=>l.id==='nn01').length,1)
  assert.equal(q.logs().find(l=>l.id==='nn01').done,true)
})
test('stale ended event after skipping ahead cannot cause a second skip',()=>{
  const p=setup()
  p.act('allplay');p.playFor(15);p.act('next')
  p.audio.emit('ended');p.flush()
  assert.equal(p.current(),'nn02')
})
test('no-repeat final replay starts fresh with no carryover',()=>{
  const p=setup({repeat:0})
  p.act('song','nn09');p.finish()
  assert.equal(p.audio.paused,true)
  p.act('play');p.playFor(2)
  p.controls.seekto({seekTime:p.audio.duration-1});p.flush();p.finish()
  assert.equal(p.logs().length,2)
  assert.equal(p.logs().filter(l=>l.done).length,1)
})
test('more than 90 percent followed by a manual skip stays incomplete',()=>{
  const p=setup()
  p.act('allplay');p.playFor(p.audio.duration*.95);p.act('next')
  const r=p.logs().find(l=>l.id==='nn01')
  assert.ok(r.ratio>.9)
  assert.equal(r.done,false)
})
test('hidden queue recovers a missed ended event once when page is visible',()=>{
  const p=setup()
  p.act('allplay');p.playFor(48);p.visibility(true)
  p.audio.paused=p.audio.ended=true;p.visibility(false)
  assert.equal(p.current(),'nn02')
  p.audio.emit('ended');p.window.emit('pageshow');p.flush()
  assert.equal(p.current(),'nn02')
})
test('network returns after loss while playing, preserving progress and a single listen',()=>{
  const p=setup()
  p.act('allplay');p.playFor(26)
  p.window.navigator.onLine=false;p.audio.error={code:2};p.audio.paused=true;p.audio.emit('error')
  assert.equal(p.get('reconnect').hidden,false)
  p.window.navigator.onLine=true;p.window.emit('online');p.flush()
  assert.equal(p.audio.paused,false);assert.equal(p.get('reconnect').hidden,true)
  assert.ok(Math.abs(p.audio.currentTime-26)<.5)
  p.finish()
  assert.equal(p.logs().filter(l=>l.id==='nn01').length,1)
  assert.equal(p.logs().find(l=>l.id==='nn01').done,true)
})
test('network error after intentional pause does not restart audio automatically',()=>{
  const p=setup()
  p.act('allplay');p.playFor(6);p.act('play')
  p.window.navigator.onLine=false;p.audio.error={code:2};p.audio.emit('error')
  p.window.navigator.onLine=true;p.window.emit('online');p.flush()
  assert.equal(p.audio.paused,true)
  p.act('play')
  assert.equal(p.audio.paused,false)
})
test('one broken track retries once before skipping to the next song',()=>{
  const p=setup()
  p.act('allplay');p.playFor(5)
  p.audio.error={code:4};p.audio.emit('error');assert.equal(p.current(),'nn01')
  p.audio.error={code:4};p.audio.emit('error');p.flush()
  assert.equal(p.current(),'nn02')
  assert.equal(p.logs().find(l=>l.id==='nn01').done,false)
})
test('blocked automatic transition shows persistent tap-to-resume and no premature record',async()=>{
  const p=setup()
  p.act('allplay');const play=p.audio.play
  p.audio.play=()=>Promise.reject({name:'NotAllowedError'})
  p.finish();await Promise.resolve();p.flush()
  assert.equal(p.current(),'nn02');assert.equal(p.audio.paused,true)
  assert.equal(p.get('reconnect').hidden,false)
  assert.equal(p.logs().length,1)
  p.audio.play=play;p.act('reconnect')
  assert.equal(p.audio.paused,false);assert.equal(p.get('reconnect').hidden,true)
  assert.equal(p.logs().length,2)
})
// Independent model of the data file. Never use the player's internal
// lookup/index helpers to calculate the expected current line.
function cueMap(p,v=p.run('version(track)')){
  const settings=p.window.SR_ALIGNMENT?.[v.url]||{}
  const skip=new Set(settings.skip||[])
  const ends=v.ends||settings.ends||{}
  const times=v.times||p.window.SR_CUES?.[v.url]||[]
  const rows=Array.from(times,(time,i)=>({i,time,skipped:skip.has(i),
    blank:!v.lyrics[i].some(Boolean),end:ends[i]??Infinity}))
  const live=rows.filter(row=>!row.skipped&&!row.blank)
  for(const [i,row] of live.entries()){
    row.next=live[i+1]?.time??v.len
    row.sample=row.time+Math.min(.05,(Math.min(row.next,row.end)-row.time)/2)
  }
  const at=seconds=>{
    const last=live.findLast(row=>row.time<=seconds)
    return last&&seconds<last.end?last.i:-1
  }
  return {rows,live,at,skip,ends}
}
function assertCue(p,seconds,delta=0){
  const s=cueMap(p)
  assert.equal(p.run('activeLine'),s.at(seconds-delta),p.current()+' at '+seconds+' shift '+delta)
}
test('all lyric versions have increasing starts in range and valid alignment metadata',()=>{
  const p=setup()
  let native=0, estimated=0, missing=0
  for(const s of p.run('SONGS'))for(const v of s.versions){
    if(!v.lyrics?.length){missing++;continue}
    const {rows,skip,ends,live}=cueMap(p,v)
    if(v.times)native++;else estimated++
    assert.equal(rows.length,v.lyrics.length,v.url)
    for(const {i,time} of rows){
      assert.ok(Number.isFinite(time)&&time>=0&&time<v.len,v.url)
      if(i>0)assert.ok(time>rows[i-1].time,v.url)
    }
    for(const i of skip)assert.ok(Number.isInteger(i)&&rows[i],v.url+' invalid skip '+i)
    for(const [i,end] of Object.entries(ends)){
      assert.ok(rows[i]&&Number.isFinite(end)&&end>rows[i].time&&end<=v.len,v.url+' end '+i+'='+end)
    }
    assert.ok(live.length>0,v.url)
  }
  assert.equal(native+estimated,242);assert.equal(missing,4)
})
test('preload next at most once, use it, revoke when skipped and avoid preloading on Data Saver',async()=>{
  const p=setup(),requests=[]
  p.window.AbortController=AbortController
  p.window.fetch=async url=>{
    requests.push(url)
    return {status:200,headers:{get:()=>20000},blob:async()=>({type:'audio/mp4',size:20000,name:url})}
  }
  p.act('allplay');p.playFor(40)
  assert.deepEqual(requests,[])
  p.playFor(p.audio.duration-50)
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(requests,['audio/nn02.m4a'])
  p.finish()
  assert.equal(p.blobs.get(p.audio.src),'audio/nn02.m4a')
  p.act('next')
  assert.equal(p.blobs.size,0)
  p.window.navigator.connection={saveData:true}
  p.finish()
  assert.equal(p.current(),'nn04')
  assert.deepEqual(requests,['audio/nn02.m4a'])
})
test('a failed prefetch leaves the normal next track URL available',async()=>{
  const p=setup()
  p.window.AbortController=AbortController;p.window.fetch=async()=>{throw Error('prefetch unavailable')}
  p.act('allplay');p.playFor(p.audio.duration-10)
  await new Promise(resolve=>setImmediate(resolve))
  p.finish()
  assert.equal(p.current(),'nn02')
  assert.equal(p.audio.src,'audio/nn02.m4a')
  assert.equal(p.audio.paused,false)
})
test('all displayed rows follow the last sung line until its end, only sung lines are seek buttons',()=>{
  const p=setup()
  p.act('lyrics','nn01')
  const update=p.run('lyricTick'),active=p.run('()=>activeLine')
  for (const s of p.run('SONGS')) for(const [i,v] of s.versions.entries()){
    p.act('pick',s.id,String(i))
    if(!v.lyrics?.length){assert.equal(active(),-1,v.url);continue}
    const {rows,at,live}=cueMap(p,v)
    const actions=p.get('panel').innerHTML.match(/<button\b[^>]*\bdata-act="line"[^>]*>/g)||[]
    const buttons=actions.map(html=>Number(html.match(/\bid="ln(\d+)"/)?.[1]))
    assert.deepEqual(buttons,live.map(row=>row.i),v.url+' interactive rows')
    for(const row of rows){
      update(row.time)
      assert.equal(active(),at(row.time),v.url+' line '+row.i)
      if(row.end<row.next-.01){
        update(row.end-.005);assert.equal(active(),row.i,v.url+' before end '+row.i)
        update(row.end+.005);assert.equal(active(),-1,v.url+' after end '+row.i)
      }
    }
  }
})
test('lyric cursor follows estimated cues, holds across spacers and switches songs on autoplay',()=>{
  const p=setup()
  p.act('allplay');p.act('lyrics')
  const {rows,live}=cueMap(p)
  p.playFor(live[0].sample);assertCue(p,p.audio.currentTime)
  const spacer=rows.find(row=>row.blank)
  p.controls.seekto({seekTime:spacer.time});p.flush()
  assertCue(p,spacer.time)
  const next=live.find(row=>row.time>spacer.time)
  p.controls.seekto({seekTime:next.sample});p.flush()
  assertCue(p,next.sample)
  p.finish();assert.equal(p.current(),'nn02')
  assert.equal(p.run('panelId'),'nn02')
  p.playFor(cueMap(p).live[1].sample)
  assertCue(p,p.audio.currentTime)
})
test('tap-to-play accepts native cues and updates lyrics on version change, including missing lyrics',()=>{
  const p=setup()
  p.act('lyrics','door')
  const {time:tick,i}=cueMap(p,p.run('byId.door.versions[0]')).live[4]
  p.act('line','door',String(tick))
  assert.ok(Math.abs(p.audio.currentTime-tick)<.1)
  assert.equal(p.run('activeLine'),i)
  p.act('pick','door','1');p.playFor(cueMap(p).live[2].sample)
  assertCue(p,p.audio.currentTime)
  p.act('song','after');p.playFor(5)
  assert.equal(p.run('activeLine'),-1)
  assert.equal(p.run('panelId'),'after')
})
test('tapping a later lyric while paused resumes at that cue and leaves skipped time uncredited',()=>{
  const p=setup()
  p.act('allplay');p.playFor(5);p.act('lyrics');p.act('play')
  const {time:tick,i}=cueMap(p).live.find(row=>row.time>p.audio.duration*.60)
  p.act('line','nn01',String(tick))
  assert.equal(p.audio.paused,false)
  assert.ok(Math.abs(p.audio.currentTime-tick)<.1)
  assert.equal(p.run('activeLine'),i)
  p.finish();assert.equal(p.logs().find(l=>l.id==='nn01').done,false)
})
test('manual lyric browsing suspends scrolling until follow, adjustment only affects this version',()=>{
  const p=setup()
  p.act('allplay');p.act('lyrics');const {live}=cueMap(p)
  p.playFor(live[1].sample)
  assertCue(p,p.audio.currentTime)
  p.act('align','','0.2')
  assertCue(p,p.audio.currentTime,.2)
  assert.equal(+p.get('ln'+live[1].i).dataset.v,live[1].time+.2)
  p.get('lyricbody').emit('touchmove');assert.equal(p.run('follow'),false)
  p.playFor(live[3].sample+.2-p.audio.currentTime);assertCue(p,p.audio.currentTime,.2)
  p.act('follow');assert.equal(p.run('follow'),true)
  p.act('next')
  const row=cueMap(p).live[1]
  assert.equal(+p.get('ln'+row.i).dataset.v,row.time)
})
test('listen boundary requires both 90 percent unique coverage and a natural end',()=>{
  const p=setup(), j=p.run('createJournal'), events=[]
  const item={url:'sound.m4a',label:'demo',len:100}
  for(const [coverage,ended,clip,expected] of [[89.9,true,false,false],[90,true,false,true],[100,false,false,false],[100,true,true,false]]){
    const clock={currentTime:0,paused:false,ended:false,played:{length:0}}
    const log=j(clock,[],rows=>events.push(rows))
    log.prepare('x',item,clip)
    assert.equal(log.playing(),true)
    clock.currentTime=100;clock.played={length:2,start:i=>i?0:100-coverage,end:i=>i?0:100}
    log.finish(ended)
    assert.equal(log.rows[0].done,expected)
  }
})
test('journal resumes the same version, combines disjoint coverage, ignores repeats',()=>{
  const p=setup(), j=p.run('createJournal'), item={url:'sound.m4a',label:'demo',len:100}
  const clock={currentTime:0,paused:false,ended:false,played:{length:0}}
  let data=[]
  const store=rows=>data=JSON.parse(JSON.stringify(rows))
  for(const [a,b,ended] of [[0,55,false],[26,65,false],[65,100,true]]){
    const log=j(clock,data,store)
    log.prepare('x',item,false,log.rows[0]);log.playing()
    clock.currentTime=b;clock.played={length:1,start:()=>a,end:()=>b}
    log.finish(ended)
    assert.equal(data.length,1);assert.equal(data[0].ratio,b/100)
    assert.equal(data[0].done,ended)
  }
})
const phone=async(pre={},album='n01')=>{
  const p=setup(pre,album,true)
  p.act('allplay');await p.settle()
  assert.equal(p.audio.paused,false)
  assert.equal(p.run('chapters.ids.length'),9)
  assert.ok(Math.abs(p.audio.duration-p.run('chapters.duration'))<.001)
  return p
}
test('phone single hidden native range advances across three boundaries to track 4, credits only heard time',async()=>{
  const p=await phone()
  const url=p.audio.src
  p.act('lyrics');p.playFor(13);p.visibility(true)
  p.jump(p.run('chapters.starts[3]')+35)
  p.visibility(false)
  assert.equal(p.current(),'nn04');assert.equal(p.run('panelId'),'nn04')
  assert.equal(p.audio.played.length,1);assert.equal(p.audio.src,url);assert.equal(p.count(),1)
  const logs=p.logs()
  assert.deepEqual(logs.map(l=>l.id),['nn04','nn03','nn02','nn01'])
  assert.equal(logs.filter(l=>l.done).length,3)
  assert.ok(logs.every(l=>l.origin==='auto'))
  assert.ok(Math.abs(logs[0].pos-35)<.05)
  assert.ok(Math.abs(logs[0].ratio-35/logs[0].len)<.001)
  assert.equal(p.get('current').textContent,'0:35')
  p.act('play');p.visibility(true);p.visibility(false);assert.equal(p.audio.paused,true)
  p.act('play');p.playFor(4)
  assert.equal(p.logs().length,4)
  assert.ok(logs.every((r,i)=>!i||r.at<logs[i-1].at),'timestamps must be chronological')
})
test('phone no-repeat hidden finish records 9, stops after song 9, all 9 are eligible in score',async()=>{
  const p=await phone({repeat:0})
  p.visibility(true);p.jump(p.audio.duration,false);p.visibility(false)
  await p.settle()
  assert.equal(p.current(),'nn09');assert.equal(p.audio.paused,true)
  assert.equal(p.logs().filter(l=>l.done).length,9)
  assert.equal(p.run('soundroomScores(SONGS,journal.rows).filter(r=>r.n===1&&r.done===1&&r.auto===1).length'),9)
})
test('phone repeat wraps by prefetching album, loop listens are excluded from scores',async()=>{
  const p=await phone()
  p.jump(p.audio.duration-17)
  await p.settle()
  p.jump(p.audio.duration)
  await p.settle()
  assert.equal(p.current(),'nn01');assert.equal(p.audio.paused,false)
  assert.equal(p.count(),2)
  assert.equal(p.requests.length,18)
  assert.equal(p.logs().filter(l=>l.done).length,9)
  assert.equal(p.logs()[0].origin,'loop')
  assert.equal(p.run('soundroomScores(SONGS,journal.rows).reduce((n,r)=>n+r.n,0)'),9)
})
test('phone lyric seek, click and lockscreen track controls use correct logical track',async()=>{
  const p=await phone()
  const base=p.run('chapters.starts[3]')
  p.jump(base+14)
  p.controls.seekto({seekTime:25});p.flush()
  assert.ok(Math.abs(p.audio.currentTime-base-25)<.001)
  p.act('lyrics');p.act('play')
  const tick=cueMap(p).live[8].time
  p.act('line','nn04',String(tick))
  assert.ok(Math.abs(p.audio.currentTime-base-tick)<.001)
  assert.equal(p.audio.paused,false)
  p.controls.nexttrack();await p.settle()
  assert.equal(p.current(),'nn05');assert.equal(p.run('chapters.ids[0]'),'nn05')
  p.act('song','nn07');await p.settle()
  assert.equal(p.current(),'nn07');assert.equal(p.run('chapters.ids[0]'),'nn07')
  p.act('next');await p.settle()
  assert.equal(p.current(),'nn08')
  assert.equal(p.logs().find(r=>r.id==='nn04').done,false)
  assert.equal(p.logs().filter(r=>r.skipped).length,3)
})
test('phone Media Session seek backward and forward relative to track 4',async()=>{
  const p=await phone()
  const base=p.run('chapters.starts[3]')
  p.jump(base+25)
  p.controls.seekbackward({seekOffset:5});p.flush()
  assert.ok(Math.abs(p.audio.currentTime-base-20)<.001)
  p.controls.seekforward({seekOffset:10});p.flush()
  assert.ok(Math.abs(p.audio.currentTime-base-30)<.001)
})
test('phone pause while batch is loading stays stopped until explicit play',async()=>{
  const p=setup({},'n01',true)
  p.act('allplay');p.act('play');await p.settle()
  assert.equal(p.audio.paused,true)
  assert.equal(p.logs().length,0)
  p.act('play');await p.settle()
  assert.equal(p.audio.paused,false);assert.equal(p.logs().length,1)
})
test('phone failed fourth download shortens group then proceeds in order',async()=>{
  const p=setup({},'n01',true)
  p.blocked.add('audio/nn04.m4a')
  p.act('allplay');await p.settle()
  assert.equal(p.run('chapters.ids.length'),3)
  p.blocked.clear()
  p.jump(p.audio.duration);await p.settle()
  assert.equal(p.current(),'nn04')
  assert.equal(p.logs().filter(l=>l.done).length,3)
})
test('phone Media Session next while hidden before timeupdate resolves the current chapter first',async()=>{
  const p=await phone()
  p.visibility(true)
  p.jump(p.run('chapters.starts[3]')+9,false)
  p.controls.nexttrack();await p.settle()
  assert.equal(p.current(),'nn05')
  assert.equal(p.logs().filter(r=>r.done).length,3)
})
test('phone preloaded queue respects next-song edits while retaining the current position and pause state',async()=>{
  const p=await phone()
  p.jump(p.run('chapters.starts[2]')+27)
  p.act('play');p.act('queuenext','nn08');await p.settle()
  assert.equal(p.audio.paused,true);assert.equal(p.run('chapters.ids[1]'),'nn08')
  assert.ok(Math.abs(p.run('playerTime()')-27)<.001)
  p.act('play');p.jump(p.run('chapters.starts[1]')+4)
  assert.equal(p.current(),'nn08')
  assert.equal(p.logs().filter(r=>r.done).length,3)
})
test('phone 99-song list advances to track 10 after a batch, skipping no songs or stats',async()=>{
  const p=await phone({},'99')
  p.jump(p.audio.duration-19)
  await p.settle()
  p.jump(p.audio.duration);await p.settle()
  assert.equal(p.current(),'nn10')
  assert.equal(p.run('chapters.ids[8]'),'nn18')
  assert.equal(p.logs().filter(l=>l.done).length,9)
  p.act('nav','insights');p.act('reach','personal')
  assert.equal(p.run('scores().filter(r=>r.n).length'),9)
  assert.match(p.get('hero').innerHTML,/9 次有效播放/)
  p.act('scope','manual')
  assert.match(p.get('hero').innerHTML,/0 次有效播放/)
  p.act('scope','auto')
  assert.match(p.get('hero').innerHTML,/9 次有效播放/)
  p.act('score','nn01');assert.match(p.get('panel').innerHTML,/100%/)
})
test('phone rapid next during initial loading only starts final selection',async()=>{
  const p=setup({},'n01',true)
  p.act('allplay');p.act('next');p.act('next');await p.settle()
  assert.equal(p.current(),'nn03');assert.equal(p.run('chapters.ids[0]'),'nn03')
  assert.equal(p.count(),1)
  assert.deepEqual(p.logs().map(l=>l.id),['nn03'])
})
test('phone background-mode toggle preserves the current heard ranges after source replacement',async()=>{
  const p=await phone()
  p.jump(p.run('chapters.starts[1]')+36)
  p.act('background');await p.settle()
  assert.equal(p.run('chapters'),null)
  assert.equal(p.current(),'nn02')
  assert.ok(Math.abs(p.audio.currentTime-36)<.01)
  p.playFor(8)
  p.act('background');await p.settle()
  assert.equal(p.current(),'nn02')
  assert.ok(Math.abs(p.audio.currentTime-44)<.01)
  p.jump(p.run('chapters.starts[1]')+5)
  assert.equal(p.current(),'nn03')
  assert.equal(p.logs().filter(r=>r.done).length,2)
  assert.equal(p.logs().filter(r=>r.id==='nn02').length,1)
})
test('phone single-repeat enabled mid-batch repeats just the current song and excludes its loop from scoring',async()=>{
  const p=await phone()
  p.jump(p.run('chapters.starts[3]')+19)
  p.act('repeat');await p.settle()
  assert.equal(p.run('chapters'),null)
  assert.equal(p.current(),'nn04')
  assert.ok(Math.abs(p.audio.currentTime-19)<.01)
  p.jump(p.audio.duration);await p.settle()
  assert.equal(p.current(),'nn04');assert.equal(p.audio.currentTime,0)
  p.jump(p.audio.duration);await p.settle()
  p.act('nav','insights');p.act('reach','personal')
  assert.equal(p.run('scores().find(r=>r.id==="nn04").n'),1)
})
const ramDb=()=>require('./endpoint.cjs')()
async function testAudience(pre={},privacy={}){
  const db=await ramDb(),p=setup(pre,'n01',false,db.endpoint,privacy)
  const listener=p.run('typeof audience!=="undefined"?audience:createAudience(()=>{})')
  function makeLog(){
    const a={paused:false,ended:false,duration:100,currentTime:0,played:{length:0}}
    const journal=p.run('createJournal')(a,pre.listens||[],()=>{},listener)
    journal.prepare('nn01',{url:'audio/nn01.m4a',len:100,label:'test'},false)
    journal.playing()
    return {journal,reach(position,ending=false){
      a.currentTime=position;a.played={length:1,start:()=>0,end:()=>position}
      if(ending)journal.finish(true)
      else journal.sample(true)
    }}
  }
  return {db,p,listener,makeLog}
}
test('analytics private defaults for GPC, DNT, explicit opt-out and no backfill on opt-in',async()=>{
  for(const [pre,privacy] of [[{sharing:'off'},{}],[{},{globalPrivacyControl:true}],[{},{doNotTrack:'1'}]]){
    const {p,db,listener,makeLog}=await testAudience(pre,privacy)
    assert.equal(listener.enabled,false)
    const a=makeLog()
    a.reach(60)
    listener.set(true)
    a.reach(100,true);await listener.flush(true)
    assert.equal(db.posts.length,0)
    const b=makeLog()
    b.reach(98,true);await listener.flush(true)
    assert.equal(db.posts.length,1)
    assert.equal(db.posts[0].replay,false)
    assert.equal(p.storage['sr3.sharing'],'on')
    assert.deepEqual(db.errors,[])
  }
})
test('analytics fresh per-play tokens, pause-resume deduplication, no private fields',async()=>{
  const {p,db,listener,makeLog}=await testAudience()
  const a=makeLog()
  a.reach(30);await listener.flush(true)
  assert.equal((await db.rows(0)).length,0)
  listener.sample(a.journal.live,'pause')
  await listener.flush(true)
  assert.equal((await db.rows(0))[0].n,1)
  a.reach(99,true);await listener.flush(true)
  assert.equal((await db.rows(0))[0].done,1)
  const b=makeLog();b.reach(10,true);await listener.flush(true)
  assert.deepEqual(db.errors,[])
  const rows=await db.rows(0)
  assert.equal(rows[0].n,2);assert.equal(rows[0].done,1)
  assert.equal(new Set(db.posts.map(r=>r.token)).size,2)
  assert.ok(db.posts.every(r=>Object.keys(r).sort().join()==='day,heard,origin,replay,rev,state,token,url'))
  assert.ok(p.messages.filter(x=>x.method==='POST').every(x=>x.opts.credentials==='omit'&&x.opts.referrerPolicy==='no-referrer'))
})
test('analytics offline retries clear on opt-out and never backfill old history',async()=>{
  const {p,db,listener,makeLog}=await testAudience({history:['nn01'],listens:[{id:'nn01',url:'audio/nn01.m4a',ratio:.9,at:1749999999999,len:90}]})
  await listener.flush(true);assert.equal(db.posts.length,0)
  const a=makeLog()
  p.window.navigator.onLine=false
  a.reach(99,true)
  assert.equal(Object.keys(p.storage).filter(k=>k.startsWith('sr3.delivery.')).length,1)
  listener.set(false)
  assert.equal(Object.keys(p.storage).filter(k=>k.startsWith('sr3.delivery.')).length,0)
  p.window.navigator.onLine=true;p.window.emit('online');await p.settle();p.elapse(2000)
  listener.set(true);await listener.flush(true)
  assert.equal(db.posts.length,0)
  const b=makeLog();b.reach(100,true);await listener.flush(true)
  assert.equal(db.posts.length,1)
  assert.equal(db.posts[0].replay,false)
})
for(const crossTab of [false,true])test('analytics opting back in mid-song via '+(crossTab?'second tab':'settings')+' excludes prior opt-out period',async()=>{
  const {p,db,listener}=await testAudience()
  const set=enabled=>crossTab?p.window.emit('storage',{key:'sr3.sharing',newValue:enabled?'on':'off'}):p.act(enabled?'acceptSharing':'stopSharing')
  p.act('allplay');p.playFor(24);await listener.flush(true)
  set(false);assert.equal(listener.enabled,false)
  p.playFor(60);set(true);assert.equal(listener.enabled,true)
  p.finish();await listener.flush(true)
  assert.ok(db.posts.every(row=>row.heard<=3800),'private minute was included')
})
test('analytics client permits all 241 eligible versions and excludes exactly the five preview versions, loops and hooks',async()=>{
  const {db,p,listener}=await testAudience()
  const j=p.run('createJournal')
  const a={currentTime:0,paused:false,duration:0,played:{length:1,start:()=>0,end:()=>a.currentTime}}
  const log=j(a,[],()=>{},listener)
  for(const s of p.run('SONGS'))for(const v of s.versions){
    for(const origin of ['manual','hook','loop']){
      a.currentTime=0;a.duration=v.len
      log.prepare(s.id,v,false,null,origin);log.playing()
      a.currentTime=v.len;log.finish(true)
    }
  }
  const versions=p.window.SONGS.flatMap(s=>s.versions).length
  for(let i=0;i<versions;i+=16)await listener.flush(true)
  assert.deepEqual(db.errors,[])
  assert.equal(db.posts.length,241)
  assert.ok(db.posts.every(post=>post.state==='end'&&post.origin==='manual'&&post.heard===10000))
  const rows=await db.rows(30)
  assert.equal(rows.length,210)
  assert.equal(rows.reduce((sum,row)=>sum+row.n,0),241)
  const scores=p.window.soundroomTotals(p.window.SONGS,rows,'manual')
  assert.equal(scores.filter(r=>r.done).length,210)
})
test('analytics network failure retries idempotently on reconnection',async()=>{
  const {db,p,listener,makeLog}=await testAudience()
  const a=makeLog()
  const fetch=p.window.fetch
  p.window.fetch=async(...args)=>{await fetch(...args);throw Error('server accepted, response interrupted')}
  a.reach(95,true);await listener.flush(true)
  assert.equal(db.posts.length,1)
  p.window.fetch=fetch;p.window.emit('online');await p.settle()
  assert.equal(db.posts.length,2)
  assert.equal((await db.rows(7))[0].n,1)
  assert.equal(Object.keys(p.storage).filter(k=>k.startsWith('sr3.delivery.')).length,0)
})
test('analytics three separate players produce combined group totals with private histories',async()=>{
  const db=await ramDb()
  for(let i=0;i<3;i++){
    const p=setup({},'n01',true,db.endpoint)
    const isManual=i===0
    if(isManual)p.act('song','nn01');else p.act('allplay')
    await p.settle()
    p.visibility(true);p.jump(p.run('chapters.starts[3]')+4)
    p.act('next');await p.settle()
    await p.run('audience.flush(true)');await p.settle()
    assert.equal(p.logs().filter(l=>l.done).length,3)
  }
  assert.deepEqual(db.errors,[])
  const rows=await db.rows(0)
  assert.equal(rows.reduce((n,r)=>n+r.done,0),9)
  assert.equal(rows.reduce((n,r)=>n+r.fast,0),3)
  const view=setup({},'n01',false,db.endpoint)
  view.act('nav','insights');await view.settle()
  assert.match(view.get('hero').innerHTML,/12 次有效播放/)
  view.act('scope','manual');assert.match(view.get('hero').innerHTML,/1 次有效播放/)
  view.act('scope','auto');assert.match(view.get('hero').innerHTML,/11 次有效播放/)
  view.act('reach','personal');assert.match(view.get('hero').innerHTML,/0 次有效播放/)
  view.act('reach','site');view.act('scope','all')
  view.act('score','nn01');assert.match(view.get('panel').innerHTML,/主動點歌 1 次 · 自動接播 2 次/)
  assert.deepEqual(view.logs(),[])
  const all=view.window.soundroomTotals(view.window.SONGS,rows)
  assert.equal(all.find(r=>r.id==='nn01').done,3)
  assert.equal(all.find(r=>r.id==='nn01').manual,1)
  assert.equal(all.find(r=>r.id==='nn01').auto,2)
  assert.equal(all.find(r=>r.id==='nn04').fast,3)
})
test('analytics opt-in during suspended playback does not backfill earlier chapters',async()=>{
  const db=await ramDb()
  const p=setup({sharing:'off'},'n01',true,db.endpoint)
  p.act('allplay');await p.settle()
  p.visibility(true);p.jump(p.run('chapters.starts[3]')+13,false)
  p.window.emit('storage',{key:'sr3.sharing',newValue:'on'})
  p.visibility(false)
  p.jump(p.run('chapters.starts[5]')+1)
  await p.run('audience.flush(true)');await p.settle()
  assert.deepEqual(db.posts.map(x=>x.url),['audio/nn05.m4a'])
  assert.equal(p.logs().filter(r=>r.done).length,5)
})
test('sync frame picks up a native cue without timeupdate, does not restart after close',()=>{
  const p=setup()
  p.act('song','door');p.act('lyrics')
  const {live}=cueMap(p)
  p.jump(live[0].sample)
  assertCue(p,p.audio.currentTime)
  p.jump(live[1].sample,false);p.frame();p.frame();p.frame()
  assertCue(p,p.audio.currentTime)
  assert.equal(p.frames.size,1)
  p.act('close');p.frame()
  assert.equal(p.frames.size,0)
  p.jump(live[3].sample,false);p.frame();assert.equal(p.run('activeLine'),-1)
})
test('sync scrubbing keeps preview active until cancellation, then restores paused position',()=>{
  const p=setup()
  p.act('song','door');p.act('lyrics')
  const {live}=cueMap(p)
  p.jump(live[1].sample);p.act('play')
  assertCue(p,live[1].sample)
  const seek=p.get('seek');seek.value=live[3].sample;seek.emit('input');p.frame()
  assertCue(p,live[3].sample)
  seek.emit('pointercancel');p.frame()
  assertCue(p,live[1].sample)
})
test('sync loop does not steal seek drag and leaves manual scrolling until follow',()=>{
  const p=setup()
  p.act('song','door');p.act('lyrics')
  const {live}=cueMap(p)
  p.jump(live[1].sample)
  const seek=p.get('seek');seek.value=live[3].sample;seek.emit('input');p.frame()
  assertCue(p,live[3].sample)
  p.jump(live[2].sample);p.frame();assertCue(p,live[3].sample)
  seek.emit('change');p.flush();p.frame()
  assertCue(p,live[3].sample)
  assert.ok(Math.abs(p.audio.currentTime-live[3].sample)<.01)
  const body=p.get('lyricbody')
  body.emit('touchmove');const scrolled=body.scrollCalls
  p.jump(live[4].sample);p.frame();assertCue(p,live[4].sample)
  assert.equal(body.scrollCalls,scrolled)
  p.act('follow');p.frame()
  assert.ok(body.scrollCalls>scrolled)
})
test('sync backwards seek from late chapter returns immediately to correct local time; offset/reset stay on version',async()=>{
  const p=await phone()
  p.act('lyrics')
  const base=p.run('chapters.starts[7]')
  p.jump(base+65);p.frame()
  const tick=cueMap(p).live[1].sample
  p.controls.seekto({seekTime:tick});p.flush();p.frame()
  assertCue(p,tick)
  p.act('align','','0.2');p.frame();assertCue(p,tick,.2)
  p.act('align','','0');p.frame();assertCue(p,tick)
  p.act('next');p.frame();await p.settle();p.frame()
  assert.equal(p.current(),'nn09');assert.equal(p.run('panelId'),'nn09')
  assertCue(p,0)
})
test('sync foreground frame across chapter boundary uses new song, following hidden sleep and visibility catch-up',async()=>{
  const p=await phone()
  p.act('lyrics');p.frame()
  const base=p.run('chapters.starts[4]')
  p.visibility(true);p.jump(base+12,false)
  p.visibility(false);p.frame()
  assert.equal(p.current(),'nn05')
  assert.equal(p.run('panelId'),'nn05')
  const next=p.run('chapters.starts[5]')
  p.jump(next-.08);p.frame()
  p.jump(next+.06,false);p.frame();p.frame();p.frame()
  assert.equal(p.current(),'nn06')
  assert.equal(p.run('panelId'),'nn06')
  assertCue(p,.06)
  assert.ok(p.frames.size<=1)
  assert.equal(p.logs().filter(l=>l.done).length,5)
})
test('sync animation only runs while lyrics are visible and playing with no duplicate loops',()=>{
  const p=setup()
  p.act('allplay');assert.equal(p.frames.size,0)
  p.act('lyrics');assert.equal(p.frames.size,1)
  p.audio.emit('playing');p.audio.emit('play')
  p.frame();assert.equal(p.frames.size,1)
  p.visibility(true);assert.equal(p.frames.size,0)
  p.visibility(false);p.window.emit('pageshow');assert.equal(p.frames.size,1)
  p.act('play');assert.equal(p.frames.size,0)
  p.act('play');p.frame();assert.equal(p.frames.size,1)
  p.act('queue');assert.equal(p.frames.size,0)
  p.act('lyrics');p.frame();assert.equal(p.frames.size,1)
  p.act('song','after');assert.equal(p.frames.size,0)
})
test('sync tracking does not jump the gun and retains current marker through large seek and repeated resume',()=>{
  const p=setup()
  p.act('song','door');p.act('lyrics')
  const {live}=cueMap(p),t=live[1].time
  p.jump(t-.02,false);p.frame();assertCue(p,t-.02)
  p.jump(t+.001,false);p.frame();assertCue(p,t+.001)
  const target=live[Math.floor(live.length*.7)].sample
  p.controls.seekto({seekTime:target});p.flush();p.frame()
  assert.equal(p.get('lyricbody').lastScroll.behavior,'auto')
  assertCue(p,target)
  p.controls.pause();p.controls.play();p.flush();p.frame()
  assert.equal(p.frames.size,1)
  p.controls.seekto({seekTime:0});p.flush();p.frame()
  assertCue(p,0)
  assert.equal(p.frames.size,1)
})
function byAlignment(p,predicate){
  for(const s of p.window.SONGS)for(const [i,v] of s.versions.entries()){
    const meta=p.window.SR_ALIGNMENT?.[v.url]
    if(!meta||!v.lyrics)continue
    const cues=cueMap(p,v),target=predicate(cues,v)
    if(target)return {s,i,v,cues,target}
  }
}
test('sync silence clears highlight without scrolling, survives pause and returns at next phrase',t=>{
  const p=setup()
  assert.ok(p.window.SR_ALIGNMENT,'missing alignment source')
  const found=byAlignment(p,c=>c.live.find(row=>row.next-row.end>.2&&row.next<c.live.at(-1).time))
  assert.ok(found,'expected at least one interior gap')
  const {s,i,target:row}=found
  p.act('pick',s.id,String(i));p.act('lyrics')
  p.jump(row.sample);p.frame();assert.equal(p.run('activeLine'),row.i)
  const body=p.get('lyricbody'),before=body.scrollCalls
  p.jump(row.end+.05,false);p.frame()
  assert.equal(p.run('activeLine'),-1);assert.equal(body.scrollCalls,before)
  p.act('play');p.frame();assert.equal(p.frames.size,0);assert.equal(p.run('activeLine'),-1)
  p.act('play');p.frame();assert.equal(p.run('activeLine'),-1)
  p.jump(row.next+.005,false);p.frame();assertCue(p,p.audio.currentTime)
  assert.notEqual(p.run('activeLine'),-1)
  p.controls.seekto({seekTime:row.end+.05});p.flush();p.frame();assert.equal(p.run('activeLine'),-1)
  p.act('align','','0.2');assert.equal(p.run('activeLine'),row.i)
  p.act('align','','0');assert.equal(p.run('activeLine'),-1)
})
test('sync skipped words remain available in full text and never activate on seek, pause or resume',t=>{
  const p=setup()
  assert.ok(p.window.SR_ALIGNMENT,'missing alignment source')
  const found=byAlignment(p,c=>c.rows.find(row=>row.skipped&&!row.blank&&row.time>0&&row.time<c.live.at(-1).time))
  assert.ok(found,'expected an unplaced written line')
  const {s,i,v,cues,target:row}=found
  p.act('pick',s.id,String(i));p.act('lyrics')
  p.act('fullWords');assert.equal(p.get('fullWords').attributes['aria-pressed'],'true')
  assert.equal(p.run('follow'),false)
  assert.ok(p.get('panel').innerHTML.includes(p.run('e')(v.lyrics[row.i][0])))
  assert.ok(!p.get('panel').innerHTML.includes('id="ln'+row.i+'"'))
  p.controls.seekto({seekTime:row.time});p.flush();p.frame();assertCue(p,row.time)
  assert.notEqual(p.run('activeLine'),row.i)
  p.controls.pause();p.frame();assertCue(p,row.time)
  p.controls.play();p.flush();p.frame();assertCue(p,row.time)
  p.act('fullWords');assert.equal(p.get('fullWords').attributes['aria-pressed'],'false')
  assert.equal(p.run('follow'),true)
  const next=cues.live.find(r=>r.time>row.time)
  p.jump(next.sample,false);p.frame();assert.equal(p.run('activeLine'),next.i)
})
test('sync only resets old per-version offsets for newly aligned recordings once',t=>{
  const before=setup()
  assert.ok(before.window.SR_ALIGNMENT,'missing alignment source')
  const key=Object.keys(before.window.SR_ALIGNMENT)[0],other='audio/door.m4a'
  const p=setup({lyricOffsets:{[key]:1.5,[other]:-1}})
  const offsets=p.read('lyricOffsets')
  assert.equal(offsets[key],undefined)
  assert.equal(offsets._vocal19[key],1.5)
  if(!before.window.SR_ALIGNMENT[other])assert.equal(offsets[other],-1)
  offsets[key]=.2
  const q=setup({lyricOffsets:offsets})
  assert.equal(q.read('lyricOffsets')[key],.2)
})

test('Pages code and all declared assets are present under the project path',()=>{
  assert.ok(fs.existsSync(path.join(root,'.nojekyll')))
  assert.doesNotMatch(html,/<base\b/i)
  for(const [,src] of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)){
    const file=localFile(src)
    if(!file.endsWith('.css'))continue
    const css=fs.readFileSync(file,'utf8')
    for(const [,asset] of css.matchAll(/url\(\s*["']?([^'") ]+)/gi)){
      if(!asset.startsWith('data:'))localFile(asset,new URL(src,pagesBase))
    }
  }
  const p=setup(),songs=p.window.SONGS
  const movieOrAudio=file=>{
    const handle=fs.openSync(localFile(file),'r')
    try{
      const header=Buffer.alloc(8)
      assert.equal(fs.readSync(handle,header),8)
      assert.equal(header.toString('ascii',4,8),'ftyp','missing ISO media payload '+file)
    }finally{fs.closeSync(handle)}
  }
  const audio=new Set()
  for(const song of songs){
    localFile(song.art)
    for(const take of song.versions){
      assert.match(take.url,/^audio\/[\w-]+\.m4a$/)
      if(take.src)assert.equal(localFile(take.src),localFile(take.url))
      movieOrAudio(take.url)
      audio.add(take.url)
    }
  }
  assert.equal(audio.size,songs.flatMap(s=>s.versions).length)
  assert.deepEqual([...audio].sort(),fs.readdirSync(path.join(root,'audio')).filter(f=>f.endsWith('.m4a')).map(f=>'audio/'+f).sort())
  for(const album of p.run('playlists'))if(album.pic)localFile(album.art||'art/'+album.pic+'.webp')
  for(const movie of p.run('media')){
    movieOrAudio('mv/'+movie.id+'.mp4')
    localFile('art/'+movie.pic+'.webp')
  }
  for(const book of ['soran','dance','ring','party'])localFile('books/'+book+'.pdf')
})
test('Pages project navigation and automatic advance preserve the subpath',()=>{
  const p=setup()
  assert.equal(p.current(),'nn01')
  p.act('nav','99')
  assert.equal(p.window.location.href,pagesBase.href+'?album=99')
  p.act('allplay')
  assert.equal(p.audio.currentSrc,pagesBase.href+'audio/nn01.m4a')
  p.finish()
  assert.equal(p.audio.currentSrc,pagesBase.href+'audio/nn02.m4a')
  p.act('nav','home')
  assert.equal(p.window.location.href,pagesBase.href)
})
test('Pages v19 cue fixtures: bilingual lines, pause and precise click-to-seek',()=>{
  const p=setup()
  p.act('allplay');p.act('lyrics')
  assert.ok(p.get('panel').innerHTML.includes('部長舉起手'))
  p.jump(6.85);p.frame()
  assert.equal(p.run('activeLine'),-1)
  const [i]=p.run('version(track).lyrics.map((line,index)=>line[0]==="부장님이 손을 들어"?index:null).filter(Number.isInteger)')
  const cue=+p.get('ln'+i).dataset.v
  assert.ok(Math.abs(cue-38.19)<.02)
  p.act('line','nn01',String(cue))
  assert.equal(p.run('activeLine'),i)
  assert.ok(Math.abs(p.audio.currentTime-cue)<.01)
  p.act('next');p.jump(4.36);p.frame()
  assert.equal(p.current(),'nn02')
  assert.equal(p.run('version(track).lyrics[activeLine][0]'),'위잉 철컥')
})
test('Pages local-only mode keeps history and scores, sends no requests even across visibility changes',async()=>{
  for(const pre of [{},{sharing:'on'}]){
    const p=setup(pre)
    p.act('allplay');p.finish()
    p.act('nav','insights')
    p.visibility(true);p.window.emit('pagehide');p.visibility(false)
    p.window.emit('online');await p.settle()
    assert.ok(p.logs().some(r=>r.id==='nn01'&&r.done))
    assert.equal(p.run('scores().find(r=>r.id==="nn01").done'),1)
    assert.equal(p.messages.length,0)
    assert.equal(Object.keys(p.storage).filter(k=>k.startsWith('sr3.delivery.')).length,0)
  }
})
test('Pages configured mode uses only the declared worker for aggregate reports and anonymous plays',async()=>{
  const db=await ramDb()
  const p=setup({},'n01',false,db.endpoint)
  p.act('allplay');p.finish()
  await p.run('audience.flush(true)');await p.settle()
  p.act('nav','insights');await p.settle()
  assert.deepEqual(db.errors,[])
  assert.ok(p.messages.some(r=>r.method==='POST'))
  assert.ok(p.messages.some(r=>r.method==='GET'))
  for(const r of p.messages){
    assert.equal(r.origin,new URL(workerURL).origin)
    assert.match(r.path,/^\/api\/listens(?:\?days=(?:0|7|30))?$/)
    assert.notEqual(r.opts.mode,'same-origin')
    assert.equal(r.opts.credentials,'omit')
    assert.equal(r.opts.referrerPolicy,'no-referrer')
  }
})
test('Pages rejects invalid statistics URLs and falls back to private local history',async()=>{
  for(const endpoint of ['/api/listens','http://example.invalid/api/listens',workerURL+'?id=1',workerURL+'#test',workerURL+'/other']){
    const p=setup({sharing:'on'},'n01',false,null,{},endpoint)
    p.act('allplay');p.finish();p.act('nav','insights')
    p.visibility(true);p.visibility(false);await p.settle()
    assert.equal(p.messages.length,0,endpoint)
    assert.equal(p.run('audience.enabled'),false)
    assert.equal(p.run('scores().find(r=>r.id==="nn01").done'),1)
  }
})

test('Leave a Star On leads the library and links through the earlier EPs outside the K-pop collections',()=>{
  const p=setup({},'home')
  assert.match(p.get('hero').innerHTML,/data-id="star".*Leave a Star On/)
  assert.match(p.get('hero').innerHTML,/211 首歌曲.*246 個版本/)
  assert.match(p.get('shelf').innerHTML,/recordlane[^>]*><button data-act="nav" data-id="star".*英語聖誕.*data-id="snow".*聖誕特輯.*data-id="tape".*data-id="street".*data-id="party"/)
  assert.equal(p.run('release.tracks.length'),99)
  assert.equal(p.run('bonus.tracks.length'),45)
  for(const [ep,route,older] of [
    ['star',/紙星星.*雪夜舞池.*聖誕包裹/,'snow'],
    ['snow',/雪夜廣場.*送貨路上.*窗邊/,'tape'],
    ['tape',/旱冰場.*辦公室.*老廠房/,'street'],
    ['street',/早班公車.*街口髮廊.*樓梯間/,'party']
  ]){
    p.act('nav',ep)
    assert.equal(p.window.location.href,pagesBase.href+'?album='+ep)
    assert.equal(p.get('hero').className,'night '+ep)
    if(ep==='star')assert.match(p.get('hero').innerHTML,/CHRISTMAS.*EN/)
    if(ep==='snow')assert.match(p.get('shelf').innerHTML,/data-id="star".*英文版/)
    if(ep==='snow')assert.match(p.get('hero').innerHTML,/CHRISTMAS.*2026\.12/)
    if(ep==='tape')assert.match(p.get('hero').innerHTML,/精修版/)
    assert.match(p.get('shelf').innerHTML,route)
    assert.ok(p.get('shelf').innerHTML.includes('data-id="'+older+'"'))
    assert.doesNotMatch(p.get('shelf').innerHTML,/books[/]/)
    assert.doesNotMatch(p.get('hero').innerHTML,/K-POP|精華串聽/)
    assert.equal(p.run('visible.join()'),[1,2,3].map(i=>ep+i).join())
  }
})
test('holiday searches find both Christmas EPs in order and allow filtering by language',()=>{
  const p=setup({},'home'),search=p.get('search')
  assert.match(p.get('tools').innerHTML,/data-id="英語"/)
  p.act('kind','英語')
  assert.equal(p.run('visible.join()'),'star1,star2,star3')
  for(const query of ['聖誕節','圣诞节','Christmas','XMAS']){
    search.value=query;search.emit('input')
    assert.equal(p.run('visible.slice(0,6).join()'),'star1,star2,star3,snow1,snow2,snow3')
    p.act('kind','英語')
    assert.equal(p.run('visible.join()'),'star1,star2,star3')
    p.act('kind','華語')
    assert.equal(p.run('visible.slice(0,3).join()'),'snow1,snow2,snow3')
  }
  search.value='snowman  on THE night shift';search.emit('input')
  assert.equal(p.run('visible[0]'),'star2')
  search.value='英文版';search.emit('input')
  assert.equal(p.run('visible.slice(0,3).join()'),'star1,star2,star3')
})
const mixPath=url=>url==='audio/glow3.m4a'?url+'?v=glow2':url
test('the female mix link previews all three tracks without replacing saved picks',()=>{
  const picks={star1:1,star2:1,star3:1,door:1}
  const p=setup({picks},'star&v=glow1&mix=2')
  assert.equal(p.count(),0)
  assert.equal((p.get('collection').innerHTML.match(/女聲新版/g)||[]).length,3)
  assert.deepEqual(p.read('picks'),picks)
  p.act('allplay')
  for(let i=1;i<=3;i++){
    assert.equal(p.audio.currentSrc,pagesBase.href+mixPath('audio/glow'+i+'.m4a'))
    if(i<3)p.act('next')
  }
  p.act('details','star3')
  assert.match(p.get('panel').innerHTML,/女聲新版.*原版/)
  p.act('pick','star3','1')
  assert.equal(p.audio.currentSrc,pagesBase.href+'audio/star3.m4a')
  p.act('pick','star3','0')
  assert.equal(p.audio.currentSrc,pagesBase.href+'audio/glow3.m4a?v=glow2')
  assert.deepEqual(p.read('picks'),{...picks,star3:0})
  const q=setup({picks:p.read('picks')},'star')
  q.act('allplay')
  assert.equal(q.audio.currentSrc,pagesBase.href+'audio/star1.m4a')
  q.act('next')
  assert.equal(q.audio.currentSrc,pagesBase.href+'audio/star2.m4a')
  q.act('next')
  assert.equal(q.audio.currentSrc,pagesBase.href+'audio/glow3.m4a?v=glow2')
})
test('each English phrase and its translation share one searchable, tappable lyric cue',()=>{
  const p=setup({},'star')
  p.act('allplay')
  p.act('lyrics')
  for(let i=1;i<=3;i++){
    const id='star'+i
    assert.equal(p.current(),id)
    const panel=p.get('panel').innerHTML
    const v=p.run('version(track)')
    const {live}=cueMap(p)
    assert.equal((panel.match(/data-act="line"/g)||[]).length,live.length)
    assert.equal((panel.match(/<span lang="en">/g)||[]).length,live.length)
    assert.equal((panel.match(/<small lang="zh-Hant">/g)||[]).length,live.length)
    assert.ok(v.lyrics.every(([en,zh])=>!en&&!zh||en.trim()&&zh.trim()))
    const row=live[Math.floor(live.length/2)]
    p.act('line',id,String(row.time))
    assert.equal(p.run('activeLine'),row.i)
    assert.equal(p.get('ln'+row.i).attributes['aria-current'],'true')
    const lookup=setup({},'home'),search=lookup.get('search')
    for(const word of v.lyrics[row.i]){
      search.value=word;search.emit('input')
      assert.ok(lookup.run('visible').includes(id))
    }
    if(i<3)p.act('next')
  }
})
test('Christmas story links choose matching recordings and respect each EP’s different order',()=>{
  const p=setup({},'star')
  for(const [en,zh] of [['star1','snow3'],['star2','snow1'],['star3','snow2']]){
    for(const [from,to,album] of [[en,zh,'snow'],[zh,en,'star']]){
      p.act('details',from)
      assert.ok(p.get('panel').innerHTML.includes('data-act="counterpart" data-id="'+to+'"'))
      p.act('counterpart',to)
      assert.equal(p.current(),to)
      assert.equal(p.window.location.href,pagesBase.href+'?album='+album)
      assert.equal(p.run('queue.join()'),[1,2,3].map(i=>album+i).join())
      assert.equal(p.audio.currentSrc,pagesBase.href+mixPath('audio/'+to.replace(/^star/,'glow')+'.m4a'))
    }
  }
})
for(const [ep,titles,revision='',audioPrefix=ep] of [
  ['star',['Leave a Star On','Snowman on the Night Shift','Special Delivery'],'','glow'],
  ['snow',['雪人值夜班','聖誕老人請簽收','留一盞星光']],
  ['tape',['倒帶舞王','格局打開','再來一首'],'?v=tape2'],
  ['street',['全車探戈','就剪一點點','聲控燈']]
]){
  test('direct '+ep+' EP link plays three songs in order with synced lyrics and working downloads',()=>{
    const p=setup({current:'party1'},ep)
    assert.equal(p.current(),ep+'1')
    p.act('allplay')
    for(const [i,title] of titles.entries()){
      const id=ep+(i+1)
      assert.equal(p.current(),id)
      assert.equal(p.run('track.title'),title)
      assert.equal(p.run('track.art'),'art/'+ep+'.jpg')
      const url='audio/'+audioPrefix+(i+1)+'.m4a'
      assert.equal(p.run('version(track).url'),url)
      const src=mixPath(url+revision)
      assert.equal(p.audio.currentSrc,pagesBase.href+src)
      p.act('details',id)
      assert.ok(p.get('panel').innerHTML.includes('href="'+src+'"'))
      p.act('lyrics',id)
      assert.match(p.get('panel').innerHTML,/data-act="line"/)
      assert.doesNotMatch(p.get('panel').innerHTML,/books[/]/)
      assert.ok(p.run('wordVersion.times.length>0 && wordVersion.times.length===wordVersion.lyrics.length'))
      assert.ok(p.run('wordVersion.times.every((t,i,a)=>t>=0 && t<wordVersion.len && (!i||t>a[i-1]))'))
      p.act('close')
      p.finish()
    }
    assert.equal(p.logs().filter(r=>r.done).length,3)
    assert.equal(p.current(),ep+'1')
  })
  test(ep+' EP uses one mobile audio stream and follows lyrics across hidden chapter transitions',async()=>{
    const p=setup({},ep,true)
    p.act('allplay');await p.settle()
    assert.deepEqual(p.requests,[1,2,3].map(i=>mixPath('audio/'+audioPrefix+i+'.m4a'+revision)))
    assert.equal(p.run('chapters.ids.length'),3)
    p.act('lyrics')
    const end=p.run('chapters.starts[2]')
    p.visibility(true)
    p.jump(end+1)
    p.visibility(false)
    assert.equal(p.current(),ep+'3')
    assert.equal(p.run('panelId'),ep+'3')
    const time=cueMap(p).live.find(cue=>cue.time>1).time
    p.act('line',ep+'3',String(time))
    assert.ok(Math.abs(p.audio.currentTime-(end+time))<.001)
    assertCue(p,time)
    assert.equal(p.logs().filter(r=>r.done).length,2)
    assert.equal(p.count(),1)
  })
}
test('earlier Mandarin EP keeps its links, songs, cues and lyric book',()=>{
  const p=setup({},'home')
  const titles=['金耳環','別動，我來','一腳蹬']
  assert.equal(p.run('release.tracks.length'),99)
  assert.equal(p.run('bonus.tracks.length'),45)
  p.act('nav','party')
  assert.equal(p.window.location.href,pagesBase.href+'?album=party')
  assert.match(p.get('shelf').innerHTML,/books[/]party.pdf/)
  assert.doesNotMatch(p.get('hero').innerHTML,/K-POP|精華串聽/)
  const linked=setup({},'party')
  assert.equal(linked.run('visible.length'),3)
  assert.equal(linked.current(),'party1')
  linked.act('allplay')
  for(let i=0;i<titles.length;i++){
    const id='party'+(i+1)
    assert.equal(linked.current(),id)
    assert.equal(linked.run('track.title'),titles[i])
    assert.equal(linked.audio.currentSrc,pagesBase.href+'audio/'+id+'.m4a'+(i===0?'?v=gold2':''))
    linked.act('lyrics',id)
    assert.match(linked.get('panel').innerHTML,/data-act="line"/)
    linked.act('close')
    linked.finish()
  }
  assert.equal(linked.logs().filter(r=>r.done).length,3)
  assert.equal(linked.current(),'party1')
})
test('background playback remuxes the Mandarin EP and updates tracks on return',async()=>{
  const p=setup({},'party',true)
  p.act('allplay')
  await p.settle()
  assert.deepEqual(p.requests,['audio/party1.m4a?v=gold2','audio/party2.m4a','audio/party3.m4a'])
  assert.equal(p.run('chapters.ids.length'),3)
  p.visibility(true)
  p.jump(p.run('chapters.starts[2]')+2)
  p.visibility(false)
  assert.equal(p.current(),'party3')
  assert.equal(p.logs().filter(r=>r.done).length,2)
  assert.equal(p.count(),1)
})
for(const [ep,revision,len] of [['party','gold2',93.134],['tape','tape2',121.573]])
test(ep+' remaster uses a fresh download and fallback URL, keeping prior listens and the analytics key',async()=>{
  const id=ep+'1',url='audio/'+id+'.m4a',src=url+'?v='+revision,db=await ramDb()
  const old={id,url,ratio:1,done:true,at:1749999999999,len}
  const p=setup({listens:[old],fav:[id]},ep,true,db.endpoint)
  assert.equal(p.run('fav.includes(current)'),true)
  assert.equal(p.run('version(track).len'),len)
  p.blocked.add(src)
  p.act('allplay');await p.settle()
  assert.equal(p.audio.currentSrc,pagesBase.href+src)
  p.act('details',id)
  assert.ok(p.get('panel').innerHTML.includes('href="'+src+'"'))
  p.playFor(32)
  await p.run('audience.flush(true)');await p.settle()
  assert.equal(p.logs().filter(r=>r.url===url).length,2)
  assert.deepEqual(db.posts.map(row=>row.url),[url])
  assert.deepEqual(db.errors,[])
})
for(const [ep,from,to,src] of [['party','party3','party1','audio/party1.m4a?v=gold2'],['star','star2','star3','audio/glow3.m4a?v=glow2']])
test(ep+' legacy prefetch and native playback share the revisioned audio key',async()=>{
  const p=setup({},ep)
  p.window.AbortController=AbortController
  p.window.fetch=async url=>({status:200,headers:{get:()=>20000},blob:async()=>({type:'audio/mp4',size:20000,name:url})})
  p.act('song',from);p.playFor(p.audio.duration-10)
  await p.settle();p.finish()
  assert.equal(p.current(),to)
  assert.equal(p.blobs.get(p.audio.src),src)
})
