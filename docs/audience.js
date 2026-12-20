'use strict';

// Per-play deduplication only. No stable browser or visitor key, no playlist,
// local history, identifying fields or exact listen timestamps in the request.
const sharedEndpoint=(()=>{
 const raw=window.SR_STATS_URL
 if(!raw)return ''
 try{
  const url=new URL(raw)
  if(url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash&&url.pathname==='/api/listens')return url.href
 }catch{}
 return ''
})()
function createAudience(changed,withdraw=()=>{}){
 if(!sharedEndpoint){
  // Offline mode must never restore old pending items, queue reports or
  // call a missing API on a static host.
  const noop=()=>{}
  return {begin:noop,sample:noop,flush:noop,set:noop,enabled:false,announce:false}
 }
 const pref='sr3.sharing'
 const prefix='sr3.delivery.'
 let localCutoff=0
 const protectedMode=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'
 let setting
 try{setting=localStorage[pref];localCutoff=Number(localStorage['sr3.noReportBefore'])||0}catch{}
 let enabled=setting==='on'||(!setting&&!protectedMode)
 const pending=new Map()
 const taipeiDay=()=>Math.floor((Date.now()+28800000)/86400000)
 let alarm,trying=false,delay=2000
 function save(item){
  try{localStorage[prefix+item.token]=JSON.stringify(item)}catch{}
 }
 function drop(item){
  if(pending.get(item.token)===item)pending.delete(item.token)
  try{
   const key=prefix+item.token
   if((JSON.parse(localStorage[key]||'null')?.rev||0)<=item.rev)delete localStorage[key]
  }catch{}
 }
 function restore(){
  try{
   for(const key of Object.keys(localStorage)){
    if(!key.startsWith(prefix))continue
    const item=JSON.parse(localStorage[key])
    if(!enabled||item.day<taipeiDay()-29){delete localStorage[key];continue}
    if(item.rev>(pending.get(item.token)?.rev||0))pending.set(item.token,item)
   }
  }catch{}
 }
 function schedule(ms){
  clearTimeout(alarm)
  if(enabled&&pending.size)alarm=setTimeout(()=>flush(),ms)
 }
 async function flush(urgent=false){
  if(!enabled||!pending.size||trying&&!urgent||navigator.onLine===false||typeof fetch!=='function')return
  const batch=Array.from(pending.values()).slice(0,16)
  trying=true
  try{
   const res=await fetch(sharedEndpoint,{
    method:'POST',body:JSON.stringify(batch),mode:'cors',redirect:'error',
    headers:{'Content-Type':'application/json'},credentials:'omit',referrerPolicy:'no-referrer',keepalive:true
   })
   if(res.status!==204&&res.status!==400)throw Error('Unavailable')
   batch.forEach(drop)
   delay=2000
   if(res.status===204)changed()
  }catch{delay=Math.min(60000,delay*2)}
  finally{trying=false;schedule(delay)}
 }
 function set(value,local=true){
  if(value&&!enabled){
   localCutoff=Date.now()-1
   if(local)try{localStorage['sr3.noReportBefore']=String(localCutoff)}catch{}
  }
  enabled=value;setting=value?'on':'off'
  if(local)try{localStorage[pref]=setting}catch{}
  if(!enabled){
   localCutoff=Date.now()
   if(local)try{localStorage['sr3.noReportBefore']=String(localCutoff)}catch{}
   pending.clear();clearTimeout(alarm);restore();withdraw()
  }
 }
 function begin(row,entries){
  if(!enabled||row.at<=localCutoff||row.clip||!['manual','auto'].includes(row.origin)||!window.crypto?.getRandomValues)return
  const token=Array.from(window.crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
  row.report={token,rev:0,day:Math.floor((row.at+28800000)/86400000),
   replay:!!row.replay&&entries.some(r=>r.id===row.id&&r.report&&r.ratio>=.25&&!r.interrupted)}
 }
 function sample(row,state){
  const meta=row?.report
  if(!enabled||!meta||row.at<=localCutoff||meta.day<taipeiDay()-29)return
  const heard=Math.min(10000,Math.max(0,Math.floor(row.ratio*10000+1e-6)))
  if(!Number.isFinite(heard))return
  if(state==='open'&&meta.state!=='pause'&&(heard-(meta.heard||0))<1500)return
  if(!meta.rev&&!heard&&!['skip','end'].includes(state))return
  if(meta.state===state&&meta.heard===heard)return
  meta.state=state;meta.heard=Math.max(meta.heard||0,heard)
  const item={token:meta.token,rev:++meta.rev,day:meta.day,url:row.url,
    heard:meta.heard,origin:row.origin,state,replay:meta.replay}
  pending.set(item.token,item);save(item)
  schedule(150)
 }
 window.addEventListener('storage',ev=>{
  if(ev.key===pref)set(ev.newValue==='on'||(!ev.newValue&&!protectedMode),false)
 })
 window.addEventListener('online',()=>{restore();flush()})
 restore();schedule(500)
 return {begin,sample,flush,set,get enabled(){return enabled},get announce(){return !setting&&enabled}}
}
