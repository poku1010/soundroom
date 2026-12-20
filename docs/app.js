'use strict';
// Each EP owns its track order. Numbered K-pop collections stay separate.
const eps=[
 {key:'star',name:'Leave a Star On',songs:window.STAR_SONGS,stops:['紙星星','雪夜舞池','聖誕包裹'],genre:'英語聖誕',kicker:'CHRISTMAS  /  EN',aliases:'聖誕節 圣诞节 Christmas Xmas 英文版 英语 英語聖誕 英文聖誕 English Christmas'},
 {key:'snow',name:'雪人值夜班',songs:window.SNOW_SONGS,stops:['雪夜廣場','送貨路上','窗邊'],genre:'聖誕特輯',kicker:'CHRISTMAS  /  2026.12',aliases:'聖誕節 圣诞节 Christmas Xmas 中文版 中文聖誕 華語聖誕 Mandarin Christmas'},
 {key:'tape',name:'反面也有歌',songs:window.TAPE_SONGS,stops:['旱冰場','辦公室','老廠房'],kicker:'MANDARIN RAP  /  精修版'},
 {key:'street',name:'這條街',songs:window.STREET_SONGS,stops:['早班公車','街口髮廊','樓梯間']},
 {key:'party',name:'散席以後',songs:window.PARTY_SONGS}
].filter(ep=>ep.songs?.length).map(({key,name,songs,stops,aliases,genre='華語饒舌',kicker='MANDARIN RAP  /  EP'})=>({
 key,name,stops,pic:key,art:songs[0].art,genre,kicker,tracks:songs.map(song=>song.id),
 songs:songs.map((song,i)=>({...song,album:name,albumAliases:aliases,record:key,track:i+1,sub:song.sub||name}))
}))
window.SONGS.unshift(...eps.flatMap(ep=>ep.songs))
// The Christmas records tell the same stories in different orders. Each
// recording keeps its own queue position, lyric timing, plays and favourites.
const holidayPairs=[['star1','snow3'],['star2','snow1'],['star3','snow2']]
const counterpart=Object.fromEntries(holidayPairs.flatMap(([a,b])=>[[a,b],[b,a]]))
const albumArt=p=>p.art||'art/'+p.pic+'.webp'
const $=id=>document.getElementById(id), all=q=>[...document.querySelectorAll(q)], A=$('audio'), S=window.SONGS, byId=Object.fromEntries(S.map(s=>[s.id,s])), ids=S.map(s=>s.id);
const icons={
refresh:'M20 11a8 8 0 1 0-1.4 5.5M20 5v6h-6',
heart:'M20.7 5.9a5.4 5.4 0 0 0-7.7 0l-1 1-1-1a5.45 5.45 0 0 0-7.7 7.7L12 22l8.7-8.4a5.4 5.4 0 0 0 0-7.7Z',
music:'M9 17V5l12-2v12M9 8l12-2M9 17a3.5 2.9 0 1 1-7 0 3.5 2.9 0 1 1 7 0M21 15a3.5 2.9 0 1 1-7 0 3.5 2.9 0 1 1 7 0',
history:'M3 5v5h5M3.6 9A9 9 0 1 1 4 17M12 7v5l3 2',
clock:'M21.2 12a9.2 9.2 0 1 1-18.4 0 9.2 9.2 0 1 1 18.4 0M12 6.8v5.5l3.5 1.8',
movie:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM10 9l5 3-5 3Z',
search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
play:'M5.5 4.4Q5.5 2 7.6 3.2L21 11q1.75 1 0 2L7.6 20.8q-2.1 1.2-2.1-1.2Z',
pause:'M5 4H10V20H5ZM14 4H19V20H14Z',
next:'M3 5Q3 3.5 4.5 4.5L15.5 11Q17 12 15.5 13L4.5 19.5Q3 20.5 3 19ZM17 4h3v16h-3Z',
prev:'M21 5Q21 3.5 19.5 4.5L8.5 11Q7 12 8.5 13l11 6.5q1.5 1 1.5-.5ZM7 4H4v16h3Z',
volume:'M3 9h4l5-5v16l-5-5H3ZM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
silent:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
queue:'M3 5h17M3 11h12M3 17h7M17 14v6l5-3Z',
mic:'M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8',
shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q2.7 0 5-3.5M14 9q2-3 4-3h3m-3-3 3 3-3 3',
repeat:'M17 2l3 3-3 3M20 5H7a4 4 0 0 0-4 4v3M7 22l-3-3 3-3m-3 3h13a4 4 0 0 0 4-4v-3',
one:'M17 2l3 3-3 3M20 5H7a4 4 0 0 0-4 4v3M7 22l-3-3 3-3m-3 3h13a4 4 0 0 0 4-4v-3M10 11l2-2v6',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
list:'M7 5h14M7 12h14M7 19h14M2.5 5H3m-.5 7H3m-.5 7H3',
sort:'M3 6h14M3 12h10M3 18h6M19 10v10m-3-3 3 3 3-3',down:'M6 9l6 6 6-6',
plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',hamb:'M3 6h18M3 12h18M3 18h18',
lock:'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4M12 15v2',
info:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 11v5M12 7.7v.3',
cover:'M3 6h18v13H3zM8 6V4h8v2M12 9a3.5 3.5 0 1 0 .01 0',
bars:'M2 11v3M6 6v12M10 3v18M14 8v8M18 5v14M22 10v4',
more:'M4 10.4a1.6 1.6 0 1 1-.01 0M12 10.4a1.6 1.6 0 1 1-.01 0M20 10.4a1.6 1.6 0 1 1-.01 0',
check:'M4 12l5 5L20 6',add:'M3 5h14M3 11h10M3 17h7M18 13v9M13.5 17.5h9',
file:'M6 2h8l5 5v15H6zM14 2v6h5M9 13h7m-7 4h5',
download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
album:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5.5 12a6.5 6.5 0 0 1 6.5-6.5M18.5 12a6.5 6.5 0 0 1-6.5 6.5',
edit:'M4 16l12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4'
}
function ico(i,fill=false){let solid=fill||['play','next','prev','pause','more'].includes(i);return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${solid?'currentColor':'none'}" stroke="${solid?'none':'currentColor'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i]}"/></svg>`}
all('[data-icon]').forEach(d=>d.innerHTML=ico(d.dataset.icon))
function e(s){return String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))}
function read(k,f){try{return JSON.parse(localStorage['sr3.'+k])??f}catch{return f}}
function save(k,v){try{localStorage['sr3.'+k]=JSON.stringify(v)}catch{}}
function fmt(t){t=Math.max(0,Math.round(+t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
function dur(t){let m=Math.round(t/60);return (m>59?Math.floor(m/60)+' 小時 ':'')+(m%60?m%60+' 分鐘':m?'':Math.round(t)+' 秒')}
function btn(a,i,t,c='ib',id='',v=''){return `<button class="${c}" data-act="${a}" data-id="${id}" data-v="${v}" title="${e(t)}" aria-label="${e(t)}">${ico(i)}</button>`}
function pill(a,i,t,id='',c='secondary',v=''){return `<button class="${c}" data-act="${a}" data-id="${id}" data-v="${v}">${i?ico(i):''}${e(t)}</button>`}
const eq='<span class="eq"><b></b><b></b><b></b><b></b></span>'
const partyBook='<a class="flat" href="books/party.pdf" target="_blank" rel="noopener">'+ico('file')+'繁中歌詞本</a>'
const sections=[['home','music','全部歌曲'],['fav','heart','我的收藏'],['history','history','最近播放'],['insights','bars','歌曲吸引力'],['videos','movie','音樂影片']]
const special=window.RECORDS
const release={key:'99',name:'午夜新歌集',pic:'n12',tracks:special.slice(0,11).flatMap(s=>s.tracks)}
const bonus={key:'extra',name:'清晨加映',pic:special[11]?.pic||'n12',tracks:special.slice(11).flatMap(s=>s.tracks)}
const featured=[...eps,...special]
const newPages=[...eps,release,...(bonus.tracks.length?[bonus]:[]),...special]
const albumKeys=['soran','dance','ring',...newPages.map(p=>p.key)]
const albumPage=s=>s.record||(s.album==='誰點的？'?'ring':s.album==='我不會跳舞'?'dance':'soran')
const query=new URLSearchParams(location.search),requested=query.get('album')
const entry=albumKeys.includes(requested)||['history','insights'].includes(requested)?requested:'home'
const playlists=[...newPages,{key:'ring',name:'誰點的？',tracks:ids.filter(x=>byId[x].album==='誰點的？'),pic:'ring'},{key:'dance',name:'我不會跳舞',tracks:ids.filter(x=>byId[x].album==='我不會跳舞'),pic:'dance'},{key:'soran',name:'大驚小怪',tracks:ids.filter(x=>byId[x].album==='大驚小怪'),pic:'soran'},{key:'kpop',name:'韓流派對',tracks:ids.filter(x=>byId[x].kind==='韓語'),pic:'00'},{key:'midnight',name:'午夜慢聽',tracks:['one-turn','hold','rain','wish','think','red','later','phone','slower','after'],pic:'05'},{key:'costume',name:'古風戲腔',tracks:['rock','hairpin','knock','bridge'],pic:'12'}]
let fav=read('fav',[]).filter(i=>byId[i]), hist=read('history',[]).filter(i=>byId[i]), custom=read('playlists',[]), picks=read('picks',{}),view=read('view','list')
let page=entry,kind='全部',sort=0,q='',visible=[],current=playlists.find(p=>p.key===entry)?.tracks[0]||read('current',S[0].id),track=byId[current]||S[0],queue=ids.slice(),regular=ids.slice(),shuffle=false,repeat=read('repeat',1),started=false,busy=0,timer,didSeek=false,focusPanel='',panelId='',activeLine=-1
if(![0,1,2].includes(repeat))repeat=1
current=track.id
// A direct link can audition a mix without writing over saved choices.
const linkedMix=new Set(entry==='star'&&query.get('v')==='glow1'?eps.find(p=>p.key==='star').tracks:[])
const version=s=>s.versions[linkedMix.has(s.id)?0:picks[s.id]]||s.versions[0], versionIdx=s=>s.versions.indexOf(version(s))
function pickVersion(id,index){linkedMix.delete(id);picks[id]=index;save('picks',picks)}
const group=()=>[...playlists,...custom].find(l=>l.key===page)
const sortNames=['預設排序','歌名排序','時長由短到長','時長由長到短']
const kinds=[['全部','全部'],['英語','英語'],['韓語','K-Pop'],['華語','華語'],['古風','古風'],['器樂','器樂']]
const media=[{id:'ring',title:'誰點的？・九首串聽',pic:'ring',time:window.RING_TIME},{id:'dance',title:'我不會跳舞・九首串聽',pic:'dance',time:window.DANCE_TIME},{id:'cheese',title:'第四張',pic:'01',time:118.7},{id:'door',title:'快關門！',pic:'00',time:112.36},{id:'sampler',title:'大驚小怪・九首串聽',pic:'soran',time:132.48}]
function inform(msg){clearTimeout(timer);$('notice').textContent=msg;$('notice').classList.add('show');timer=setTimeout(()=>$('notice').classList.remove('show'),2450)}
function nav(){
 $('sections').innerHTML=sections.map(([key,i,t])=>pill('nav',i,t,key,'sbmenu'+(page===key&&!q?' active':''))).join('')
 $('lists').innerHTML=[...playlists,...custom].map(l=>`<button data-act="nav" data-id="${l.key}" class="playlist${page===l.key&&!q?' active':''}">${l.pic||l.tracks.length?'<img src="'+(l.pic?albumArt(l):byId[l.tracks[0]].art)+'" alt="">':'<i class="blank">'+ico('music')+'</i>'}<span>${e(l.name)}<small>${l.tracks.length} 首歌曲</small></span></button>`).join('')
}
function heart(id){let yes=fav.includes(id);return `<button class="ib heart ${yes?'yes':''}" data-act="fav" data-id="${id}" aria-label="${yes?'取消收藏':'加入收藏'} ${e(byId[id].title)}" title="${yes?'取消收藏':'加入收藏'}" aria-pressed="${yes}">${ico('heart',yes)}</button>`}
function getSub(s){return s.record==='star'||versionIdx(s)?version(s).label:s.sub}
function ti(s,tag=true){return `<div class="namebox"><div class="titlewrap"><span class="tracktitle"${s.kind==='英語'?' lang="en"':''}>${e(s.title)}</span>${tag&&s.mv&&!versionIdx(s)?'<button data-act="movie" class="mvtag" data-id="'+s.id+'" title="播放 MV">MV</button>':''}</div><span class="subtitle elip${tag?' mTime':''}" data-duration="${fmt(version(s).len)}">${e(getSub(s))}</span></div>`}
const isPlaying=()=>loading?loading.auto:!A.paused&&!A.ended
const openMenu=(id)=>btn('menu','more','更多選項 · '+byId[id].title,'ib more',id)
function num(id,n){return id===current&&isPlaying()?eq:String(n+1).padStart(2,'0')}
function record(id,n){
 const s=byId[id],v=s.versions.length,cur=id===current,c=' data-track="'+id+'" data-act="song" data-id="'+id+'"'
 if(view==='grid')return `<div class="tile${cur?' cur':''}"${c}><button class="poster" data-act="song" data-id="${id}" aria-label="播放 ${s.title}"><img loading="lazy" src="${s.art}" alt=""><span class="ib">${ico(cur&&isPlaying()?'pause':'play')}</span></button><div class="trackmain">${ti(s,false)}${heart(id)}${openMenu(id)}</div></div>`
 return `<div class="tablegrid track${cur?' cur':''}"${c}><button data-act="song" data-id="${id}" class="num" aria-label="播放 ${s.title}">${num(id,n)}</button><div class="trackmain"><img src="${s.art}" loading="lazy" alt="">${ti(s)}</div><span class="genre">${e(s.genre)}</span>${v>1?'<button class="versions" data-act="versions" data-id="'+id+'">'+v+' 版本'+ico('down')+'</button>':s.album&&s.hook?pill('hook','play',s.record?'聽精華':'聽副歌',s.id,'versions cue'):'<span class="versions solo">單曲</span>'}${heart(id)}<span class="tc">${fmt(version(s).len)}</span>${openMenu(id)}</div>`
}
let chapters=null
const clock=chapterClock(A,()=>chapters)
const audience=createAudience(invalidateShared,()=>{
 for(const row of journal.rows)delete row.report
 save('listens',journal.rows)
 $('sharingNote').hidden=true
})
$('sharingNote').hidden=!audience.announce
const journal=createJournal(clock,read('listens',[]).filter(r=>byId[r.id]?.versions.some(v=>v.url===r.url)),rows=>{
 try{localStorage['sr3.listens']=JSON.stringify(rows)}catch{
  if(!warnedStorage){warnedStorage=true;inform('無法儲存紀錄，本次僅保留在這個分頁')}
 }
},audience)
let warnedStorage=false,historyMode='all',historyLimit=50
const onHistory=()=>page==='history'&&!q
function historyRows(){
 const known=new Set(journal.rows.map(row=>row.id))
 return journal.rows.concat(hist.filter(id=>!known.has(id)).map(id=>({id,legacy:true})))
}
function meetsMode(row){
 return historyMode==='all'||(historyMode==='done'?row.done:!row.legacy&&!row.clip&&!row.done)
}
function heardText(r){
 if(r.legacy)return '舊紀錄 · 進度未知'
 const percent=Math.min(100,Math.floor(r.ratio*100+0.0001))
 return (r.clip?'試聽':r.done?'已完播':r===journal.live&&isPlaying()?'播放中':'未完播')+' · '+percent+'%'
}
function historyRow(r){
 const s=byId[r.id], v=s.versions.find(v=>v.url===r.url)||version(s)
 const i=journal.rows.indexOf(r),now=r===journal.live&&isPlaying()
 const when=r.legacy?'':new Date(r.at).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})+' · '
 const resume=!r.done&&!r.clip&&r.pos>1&&r.pos<r.len-1
 const action=now?'暫停':resume?'續播':'播放'
 return `<div class="entry${r.done?' finished':''}" data-log="${i}">
  <button data-act="replay" data-id="${s.id}" data-v="${i}" class="historyPlay" aria-label="${action} ${e(s.title)}">
   <span class="entryArt"><img loading="lazy" src="${s.art}" alt="">${ico(now?'pause':'play')}</span>
   <span class="entryName"><strong>${e(s.title)}</strong><small>${e(when)}${e(v.label)}</small></span>
   <span class="entryStatus"><strong>${heardText(r)}</strong><small>${r.legacy?fmt(v.len):(resume&&!now?'續播 '+fmt(r.pos):'已聽 '+fmt(r.ratio*r.len))+' / '+fmt(r.len)}</small></span>
   ${r.legacy?'':'<span class="heardBar"><i style="width:'+Math.min(100,r.ratio*100)+'%"></i></span>'}
  </button>${openMenu(s.id)}
 </div>`
}
function drawHistory(resetScroll){
 const rows=historyRows(),matches=rows.filter(meetsMode)
 visible=[...new Set(matches.map(r=>r.id))]
 const n=journal.rows.filter(r=>!r.clip).length,done=journal.rows.filter(r=>r.done).length
 $('hero').className='historyHero'
 $('hero').innerHTML='<div class="eyebrow">'+ico('history')+'RECENTLY PLAYED</div><h1>最近播放</h1>'+
 '<div class="summary">'+new Set(rows.map(r=>r.id)).size+' 首歌曲<b></b>播放 '+n+' 次<b></b>完播 '+done+' 次</div>'+
 (visible.length?'<div class="actions">'+pill('allplay','play','播放全部','','primary')+pill('mix','shuffle','隨機播放')+'</div>':'')
 $('shelf').innerHTML='<p class="historyNote">僅保存在這個瀏覽器，最多 1,000 次。實際聽過至少 90% 且播至結尾才算完播。跳過的段落、重複聽的部分不會累加，試聽與舊紀錄不列入統計。</p>'+pill('nav','bars','查看歌曲吸引力','insights','flat fromHistory')
 $('tools').innerHTML='<div class="filters">'+[['all','全部'],['done','已完播'],['partial','未完播']].map(([k,t])=>pill('historyMode','',t,k,'pill'+(k===historyMode?' active':''))).join('')+'</div>'+(rows.length?pill('clearhist','','清除紀錄','','flat'):'')
 $('collection').innerHTML=matches.length?matches.slice(0,historyLimit).map(historyRow).join('')+
 (matches.length>historyLimit?pill('moreHistory','','顯示更多','','pill moreHistory'):''):
 '<div class="empty">'+ico('history')+'<h3>'+(rows.length?'目前沒有符合的紀錄':'還沒有播放紀錄')+'</h3>'+pill('home','music','瀏覽所有歌曲')+'</div>'
 if(resetScroll)window.scrollTo(0,0)
}
function refreshHistory(){
 if(!onHistory())return
 const el=$('collection').querySelector('[data-log="0"]')
 if(el&&journal.live)el.outerHTML=historyRow(journal.live)
}
function replay(id,i){
 const r=journal.rows[i],s=byId[id]
 if(r&&r===journal.live&&r.id===id&&!sampler){toggle();return}
 configureQueue(visible,id)
 if(!r||r.id!==id){start(id);return}
 pickVersion(id,s.versions.findIndex(v=>v.url===r.url))
 const resume=!r.done&&!r.clip&&r.pos>1&&r.pos<r.len-1
 start(id,resume?r.pos:0,true,false,resume?r:null)
}
let reach=sharedEndpoint?'site':'personal',siteRows=[],siteDays=-1,siteLoad='idle',siteTime=0,fetchNumber=0
function invalidateShared(){
 siteTime=0
 if(onStats()&&reach==='site'&&!document.hidden)loadShared(true)
}
function loadShared(force=false){
 if(!sharedEndpoint)return
 if(!force&&siteDays===period&&(siteLoad==='loading'||siteLoad==='error'||siteTime&&Date.now()-siteTime<30000))return
 const number=++fetchNumber,days=period
 if(siteDays!==days)siteRows=[]
 siteLoad='loading';siteDays=days
 if(typeof fetch!=='function'){siteLoad='error';return}
 fetch(sharedEndpoint+'?days='+days,{cache:'no-store',mode:'cors',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'})
  .then(res=>{if(!res.ok)throw Error();return res.json()})
  .then(data=>{
   if(number!==fetchNumber)return
   if(data.days!==days||!Array.isArray(data.rows))throw Error()
   siteRows=data.rows;siteTime=Date.now();siteLoad='ok'
  }).catch(()=>{if(number===fetchNumber)siteLoad='error'})
  .finally(()=>{
   if(number!==fetchNumber||reach!=='site')return
   if(onStats())drawStats()
   if(focusPanel==='score')scorePanel(panelId)
  })
}
function sharingPanel(){
 if(!sharedEndpoint){
  panel('sharing','收聽統計設定','<p>此版本只記錄這個瀏覽器的收聽進度、完播、快切和重播。資料保存在這部裝置，沒有送到全站排行榜。</p>'+
   '<p>原站的匿名統計仍可查看。不同網址的個人紀錄和收藏各自儲存。</p>'+
   '<a class="flat" target="_blank" rel="noopener noreferrer" href="https://nana-soundroom-97.minna.chatgpt.site/?album=insights">查看原站排行榜 ↗</a>')
  return
 }
 panel('sharing','收聽統計設定','<button class="bgMode" data-act="toggleShare" aria-pressed="'+audience.enabled+'"><span>參與全站匿名統計<small>'+(audience.enabled?'已開啟 · 點一下關閉':'已關閉 · 只保留個人紀錄')+'</small></span><i></i></button>'+
 '<p>Soundroom 會彙總你在這個瀏覽器的播放結果，讓大家比較歌曲的吸引力。關閉後仍可正常播放。</p>'+
 '<p>參與時會傳送曲目、日期、點歌方式、已聽比例、完播、快切及重播狀態。每次播放使用獨立的隨機編號，讓續播更新同一筆資料。</p>'+
 '<p>統計資料庫不記錄姓名、IP 或裝置識別碼。公開頁面只顯示彙總數據。超過 30 天的紀錄會在下次寫入時合併為每日總數。</p>'+
 '<p>關閉後停止傳送新資料，已計入的匿名結果會保留。收藏、完整收聽歷史與續播位置留在本機。</p>')
}
function sharingChoice(value){
 if(!sharedEndpoint)return
 audience.set(value)
 $('sharingNote').hidden=true
 if(focusPanel==='sharing')sharingPanel()
 if(onStats())drawStats()
 inform(value?'已開啟匿名收聽統計':'已停止參與全站統計')
}
function reportTools(){
 const global=reach==='site'
 const button=(id,name)=>'<button data-act="reach" data-id="'+id+'" aria-pressed="'+(id===reach)+'">'+name+'</button>'
 const label=siteLoad==='error'?'連線失敗，點此重試':siteLoad==='loading'?'更新中…':'更新於 '+new Date(siteTime).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false})
 return '<div class="scopeLine"><div class="audienceTabs">'+(sharedEndpoint?button('site','全站')+button('personal','我的'):button('personal','本機統計'))+'</div>'+
 '<select id="scorePeriod" aria-label="統計期間">'+[[0,'全部時間'],[7,'近 7 天'],[30,'近 30 天']].map(([d,t])=>'<option value="'+d+'"'+(period===d?' selected':'')+'>'+t+'</option>').join('')+'</select></div>'+
 '<div class="reportLine">'+(global?'<span>匿名彙總 · 按播放次數計算</span><button data-act="syncStats" aria-label="重新整理全站統計">'+label+ico('refresh')+'</button>':'<span>這個瀏覽器 · 最近 1,000 筆紀錄</span>')+'</div>'+
 '<div class="reportLine">'+scoringNotes()+'<button class="privacyLink" data-act="sharing">統計設定</button></div>'
}
let scope='all',period=0
const onStats=()=>page==='insights'&&!q
const pct=n=>Math.round(n*100)+'%'
function scores(filtered=true){
 if(reach==='site')return window.soundroomTotals(S,siteRows,filtered?scope:'all')
 const earliest=filtered&&period?(Math.floor((Date.now()+28800000)/86400000)-period+1)*86400000-28800000:0
 const rows=journal.rows.filter(r=>!(r===journal.live&&isPlaying())&&r.at>=earliest&&(!filtered||scope==='all'||r.origin===scope))
 return window.soundroomScores(S,rows)
}
function scoreLine(r,i){
 const s=byId[r.id]
 return `<button class="rankRow" data-act="score" data-id="${r.id}">
 <span class="place">${r.n>=5?String(i+1).padStart(2,'0'):'·'}</span><img loading="lazy" src="${s.art}" alt="">
 <span class="rankTitle"><strong>${e(s.title)}</strong><small>${r.n?r.n+' 次 · 平均聽 '+pct(r.mean)+' · 完播 '+pct(r.done/r.n):e(s.genre)}</small>
 ${r.n?'<span class="scoreMeter"><i style="width:'+r.score+'%"></i></span>':''}</span>
 <span class="rankVal">${r.n?r.score.toFixed(1):'—'}<small>${r.n?r.confidence:'尚無紀錄'}</small></span></button>`
}
function scoringNotes(){
 return '<details class="scoringNotes"><summary>吸引力怎麼算？</summary>'+
 '<p>'+(reach==='site'?'全站統計來自參與的聽眾，按播放次數計算，同一人可以收聽多次。統計從功能上線後開始，日期以台北時間為準。':'個人統計只使用這個瀏覽器最近 1,000 筆播放。')+'同一首歌的各版本合併計算。正在播放、精華、試聽、從中段開始、系統連續循環和載入失敗都不計分。暫停後會先計入實聽進度，續播則更新原紀錄。</p>'+
 '<p>每次播放分別計算實際聽過多少，不重複計算相同段落。完播要聽過至少 90% 且播到最後。聽不到 10 秒或 10% 就主動換歌算快切。曾聽過至少四分之一，之後再親自點歌才算主動重播。</p>'+
 '<p>平均實聽比例占 55 分、完播率占 35 分、主動重播率占 10 分，快切率最多扣 15 分。各比例都以有效播放次數為分母，原始分數最低為 0 分。</p>'+
 '<p>為避免少量播放造成高估，先加入 5 次各 50 分的中性參考值，再取平均。累積 5 次才參與排名，15 次起標示為較穩定。自動接播與手動點歌可分開比較，舊紀錄沒有來源時只計入全部。</p></details>'
}
function drawStats(resetScroll=false){
 if(reach==='site')loadShared()
 const unknown=reach==='site'&&siteLoad!=='ok'&&!siteRows.length
 const list=scores(),played=list.filter(r=>r.n),eligible=played.filter(r=>r.n>=5)
 visible=played.map(r=>r.id)
 const n=played.reduce((sum,r)=>sum+r.n,0)
 $('hero').className='historyHero scoreHero'
 $('hero').innerHTML='<div class="eyebrow">'+ico('bars')+'LISTENING INSIGHTS</div><h1>歌曲吸引力</h1>'+
  '<div class="summary">'+(unknown?(siteLoad==='loading'?'全站統計載入中…':'暫時無法取得全站統計'):played.length+' 首歌<b></b>'+n+' 次有效播放<b></b>'+eligible.length+' 首上榜')+'</div>'+
  '<div class="actions">'+(played.length?pill('allplay','play','播放榜單','','primary'):pill('nav','music','選歌來聽','home','primary'))+pill('nav','history','最近播放','history')+'</div>'
 $('shelf').innerHTML=reportTools()
 $('tools').innerHTML='<div class="filters">'+[['all','全部'],['manual','主動點歌'],['auto','自動接播']].map(([id,t])=>pill('scope','',t,id,'pill'+(scope===id?' active':''))).join('')+'</div>'
 const section=(label,rs)=>rs.length?'<h3 class="scoreHeading">'+label+'<small>'+rs.length+' 首</small></h3>'+rs.map(scoreLine).join(''):''
 const rest=list.filter(r=>!r.n)
 $('collection').innerHTML=unknown?(siteLoad==='error'?pill('syncStats','refresh','重新載入','','pill'):''):section('吸引力排名',eligible)+
 (played.length?'':'<p class="noScores">這個範圍還沒有有效播放。每首累積 5 次就能參與排名。</p>')+
 section('觀察中 · 滿 5 次上榜',played.filter(r=>r.n<5))+
 (rest.length?'<details class="remaining"><summary>尚無有效播放 · '+rest.length+' 首</summary>'+rest.map(scoreLine).join('')+'</details>':'')
 if(resetScroll)window.scrollTo(0,0)
}
function scorePanel(id){
 if(reach==='site'){
  loadShared()
  if(siteLoad!=='ok'&&!siteRows.length){
   panel('score','歌曲吸引力',siteLoad==='error'?pill('syncStats','refresh','重新載入','','pill'):'<p>正在載入全站統計…</p>',id)
   return
  }
 }
 const r=scores(onStats()||reach==='site'&&scope!=='all').find(r=>r.id===id),s=byId[id]
 const pair=(k,v)=>'<div><strong>'+v+'</strong><small>'+k+'</small></div>'
 const title=(reach==='site'?'全站':'我的')+' · '+((onStats()||reach==='site')?({all:'全部',manual:'主動點歌',auto:'自動接播'})[scope]+' · '+(period?'近 '+period+' 天':'全部時間'):'全部播放')
 const metrics=r.n?'<section class="scoreNumbers">'+pair('平均實聽',pct(r.mean))+pair('完播率',pct(r.done/r.n))+pair('快切率',pct(r.fast/r.n))+pair('主動重播',r.replay+' 次')+'</section>'+
 '<div class="subhead">實際聽過多少</div>'+['至少 10 秒','至少 25%','至少一半','至少 75%','至少 90%','完播'].map((label,i)=>{
  const part=i===5?r.done/r.n:r.retention[i]
  return '<div class="barRow"><span>'+label+'</span><span class="scoreMeter"><i style="width:'+pct(part)+'"></i></span><strong>'+pct(part)+'</strong></div>'
 }).join('')+'<p class="dim">共 '+r.n+' 次有效播放 · 主動點歌 '+r.manual+' 次 · 自動接播 '+r.auto+' 次'+(r.n>r.auto+r.manual?' · 來源未知 '+(r.n-r.auto-r.manual)+' 次':'')+'</p>':''
 panel('score','歌曲吸引力','<div class="scoreIntro"><img src="'+s.art+'" alt=""><div><h2>'+e(s.title)+'</h2><small>'+title+'</small></div><div class="rankVal">'+(r.n?r.score.toFixed(1):'—')+'<small>'+r.confidence+'</small></div></div>'+
 '<p class="dim">'+e(r.hint)+'</p>'+metrics+scoringNotes()+'<div class="actions">'+pill('listen',id===current&&isPlaying()?'pause':'play',id===current&&isPlaying()?'暫停':'播放',id,'primary')+pill('nav','bars','查看排名','insights')+'</div>',id)
}
document.addEventListener('change',ev=>{if(ev.target.id==='scorePeriod'){period=+ev.target.value;drawStats()}})
function epShelf(p){
 const home=pill('nav','music','全部歌曲','home','flat')
 if(p.key==='party')return '<div class="shelftop"><h2>喜宴、續攤、送站</h2><div>'+partyBook+home+'</div></div>'
 const previous=eps[eps.indexOf(p)+1]
 const english=p.key==='snow'&&eps.some(ep=>ep.key==='star')
 const previousName=previous?.key==='snow'?'中文版 · '+previous.name:previous?.name
 const stops=p.stops.map(place=>'<span>'+e(place)+'</span>').join('')
 return '<div class="shelftop epShelf '+p.key+'"><h2 class="epRoute">'+stops+'</h2><div>'+
  (english?pill('nav','album','英文版','star','flat'):'')+
  (previous?pill('nav','album',previousName,previous.key,'flat'):'')+home+'</div></div>'
}
function draw(resetScroll=false){
 nav();if(onHistory())return drawHistory(resetScroll)
 if(onStats())return drawStats(resetScroll)
 const p=group(),movies=!q&&page==='videos'
 let list=q?ids.slice():p?p.tracks.slice():page==='fav'?fav.slice():ids.slice()
 if(q){let words=q.toLowerCase().replace(/['’\s]/g,'');list=list.filter(id=>{let s=byId[id];return [s.title,s.genre,s.album,s.albumAliases,s.story,s.sub,s.kind,s.id,s.kind==='韓語'?'KPOP K-POP':'',...s.versions.map(v=>v.label+' '+(v.lyrics||[]).flat().join(''))].join(' ').toLowerCase().replace(/['’\s]/g,'').includes(words)})}
 let allkinds=new Set(list.map(x=>byId[x].kind))
 if(kind!=='全部'&&!allkinds.has(kind))kind='全部'
 visible=list.filter(id=>kind==='全部'||byId[id].kind===kind)
 if(sort)visible.sort((a,b)=>sort===1?byId[a].title.localeCompare(byId[b].title,'zh-TW'):(sort===2?1:-1)*(version(byId[a]).len-version(byId[b]).len))
 let sec=visible.reduce((tot,k)=>tot+version(byId[k]).len,0)
 let h=q?'搜尋結果':p?p.name:page==='home'?'原創音樂庫':sections.find(a=>a[0]===page)[2]
 const album=['soran','dance','ring'].includes(page)&&!q, night=!q&&newPages.includes(p), annual=night&&(p===release||p===bonus), customPage=p&&!p.pic&&!q
 const ep=night&&eps.includes(p), spotlight=page==='home'&&!q&&kind==='全部'&&eps[0]
 const hint=ep?p.kicker:night?(annual?'SOUNDROOM  /  K-POP':'K-POP  /  '+String(special.indexOf(p)+1).padStart(2,'0')):q?'SEARCH':p?(album?(page==='ring'?'WHO ORDERED THIS?   /   ALBUM':page==='dance'?'I CAN’T DANCE!   /   ALBUM':'소란주의보   /   ALBUM'):'PLAYLIST'):({home:'ORIGINAL COLLECTION',fav:'FAVORITES',history:'RECENTLY PLAYED',videos:'MUSIC VIDEOS'})[page]
 const summary=movies?'5 部影片<b></b>2 部 MV、3 部專輯串聽':visible.length+' 首歌曲'+(visible.length?'<b></b>'+dur(sec):'')+(!q&&page==='home'&&kind==='全部'?'<b></b>'+S.reduce((n,s)=>n+s.versions.length,0)+' 個版本':'')
 const actions=night&&!ep?pill('allplay','play','播放全部','','primary')+pill('sample','bars','精華串聽'):movies?pill('movie','play','播放 MV','cheese','primary')+pill('movie','album','新輯串聽','ring'): (visible.length?pill('allplay','play','播放全部','','primary')+(album?pill('movie','movie','精華串聽',page==='soran'?'sampler':page):pill('mix','shuffle','隨機播放')):'')+(customPage?btn('editlist','edit','編輯播放清單','ib',page):'')
 $('hero').className=ep?'night '+p.key:night?'night':album?'is-'+page:''
 $('hero').style.setProperty('--cover',night?'url('+albumArt(p)+')':'none')
 let showcase=!q&&(page==='home'&&kind==='全部'||annual), ix=page==='extra'?special.slice(11):page==='99'?special.slice(0,11):featured
 $('shelf').innerHTML=showcase?'<div class="shelftop"><h2>'+(annual?'按專輯聽':'新上架 · '+featured.length+' 張專輯')+'</h2><div>'+(bonus.tracks.length&&page!=='extra'?pill('nav','album','清晨加映 · '+bonus.tracks.length,'extra','flat'):'')+(annual?(bonus.tracks.length&&page==='extra'?pill('nav','album','午夜新歌集','99','flat'):pill('nav','music','全部歌曲','home','flat')):pill('nav','album',release.tracks.length+' 首新歌','99','flat'))+'</div></div><div class="recordlane'+(annual?' full':'')+'">'+ix.map(r=>'<button data-act="nav" data-id="'+r.key+'" aria-label="專輯 '+e(r.name)+'"><img src="'+albumArt(r)+'" alt=""><strong>'+e(r.name)+'</strong><small>'+e(r.genre)+' · '+r.tracks.length+' 首</small></button>').join('')+'</div>':ep?epShelf(p):night?'<div class="shelftop"><h2>'+e(p.ko)+'</h2>'+pill('nav','album','新歌總覽',special.indexOf(p)>=11?'extra':'99','flat')+'</div>':''
 $('hero').innerHTML=`${spotlight?'<button class="epJump '+spotlight.key+'" data-act="nav" data-id="'+spotlight.key+'"><img src="'+albumArt(spotlight)+'" alt="">新上架 · '+e(spotlight.name)+ico('next')+'</button>':'<div class="eyebrow">'+ico('bars')+hint+'</div>'}<h1>${e(h)}</h1><div class="summary">${summary}</div>${actions?'<div class="actions">'+actions+'</div>':''}`
 let filters=night&&!ep?'<strong>歌曲</strong>'+pill('mix','shuffle','隨機播放','','flat'):allkinds.size>1?kinds.filter(([k])=>k==='全部'||allkinds.has(k)).map(([k,t])=>pill('kind','',t,k,'pill'+(k===kind?' active':''))).join(''):album?'<a class="flat" href="books/'+page+'.pdf" target="_blank" rel="noopener">中韓歌詞本與舞步</a>':q?pill('clear','','清除搜尋','','pill'):customPage?pill('picklist','add','加入歌曲',page,'pill'):'<strong>歌曲</strong>'

 $('tools').innerHTML=movies?'<h3>精選影片</h3>':`<div class="filters">${filters}</div><div class="toolsRight"><button class="sortbtn" data-act="sort" aria-label="排序">${ico('sort')}<span>${sortNames[sort]}</span>${ico('down')}</button><span class="vline"></span><div class="view">${btn('layout','list','列表模式','ib '+(view==='list'?'active':''),'list')}${btn('layout','grid','格狀模式','ib '+(view==='grid'?'active':''),'grid')}</div></div>`
 const thead='<div class="tablehead tablegrid"><span class="tc">#</span><span>歌曲名稱</span><span class="genre">曲風</span><span>試聽 / 版本</span><span></span><span class="tc" title="時長">'+ico('clock')+'</span><span></span></div>'
 $('collection').innerHTML=movies?'<div class="videos">'+media.map(x=>`<div class="tile"><button class="poster" data-act="movie" data-id="${x.id}" aria-label="播放${e(x.title)}"><img src="art/${x.pic}.webp" alt=""><span class="ib">${ico('play')}</span></button><div class="tracktitle">${e(x.title)}</div><span class="subtitle">${['sampler','dance','ring'].includes(x.id)?'精華串聽':'繁中字幕 MV'} · ${fmt(x.time)}</span></div>`).join('')+'</div>':visible.length?(view==='list'?thead:'')+'<div class="'+(view==='grid'?'gridview':'rows')+'">'+visible.map(record).join('')+'</div>':`<div class="empty">${ico(q?'search':page==='fav'?'heart':'music')}<h3>${q?'找不到符合的歌曲':page==='fav'?'還沒有收藏':page==='history'?'還沒有播放紀錄':'清單裡還沒有歌曲'}</h3>${q?'試試歌名、歌詞或繁中翻譯。':page==='fav'?'點一下歌曲旁的愛心，就能在這裡找到它。':''}${customPage?pill('picklist','add','加入歌曲',page):pill('home','music','瀏覽所有歌曲')}</div>`
 if(resetScroll)window.scrollTo(0,0)
}
function enter(dest){
 if(dest!==page){try{const u=new URL(location.href);if(albumKeys.includes(dest)||['history','insights'].includes(dest))u.searchParams.set('album',dest);else u.searchParams.delete('album');history.replaceState(null,'',u)}catch{}}
 page=dest;historyMode='all';historyLimit=50;kind='全部';q='';sort=0;$('search').value='';document.body.classList.remove('open');closePanel();draw(true)
}
function syncPlaying(){
 const on=isPlaying()
 syncWordFrame()
 try{if('mediaSession' in navigator)navigator.mediaSession.playbackState=on?'playing':'paused'}catch{}
 document.body.classList.toggle('playing',on)
 $('play').innerHTML=ico(on?'pause':'play')
 $('play').title=on?'暫停':'播放';$('play').setAttribute('aria-label',$('play').title)
 $('shuffle').classList.toggle('active',shuffle);$('shuffle').setAttribute('aria-pressed',String(shuffle))
 $('repeat').innerHTML=ico(repeat===2?'one':'repeat');$('repeat').classList.toggle('active',!!repeat)
 $('repeat').title=['播完停止','清單循環','單曲循環'][repeat];$('repeat').setAttribute('aria-label',$('repeat').title)
 all('[data-track]').forEach((r,n)=>{let id=r.dataset.track;r.classList.toggle('cur',id===current);let c=r.querySelector('.num');if(c)c.innerHTML=num(id,n);let g=r.querySelector('.poster .ib');if(g)g.innerHTML=ico(on&&id===current?'pause':'play')})
 all('[data-act="listen"]').forEach(b=>{b.innerHTML=ico(on&&b.dataset.id===current?'pause':'play')+(on&&b.dataset.id===current?'暫停':'播放')})
}
function showNow(){
 $('now').innerHTML=`<button class="trackmain" data-act="details" data-id="${current}" aria-label="正在播放 · ${track.title}"><img alt="" src="${track.art}">${ti(track,false)}</button>${heart(current)}`
 $('duration').textContent=fmt(version(track).len)
 $('seek').max=version(track).len
 try{if('mediaSession' in navigator&&window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:track.title,artist:getSub(track),album:track.album||'Soundroom',artwork:[{src:track.art,type:/\.jpe?g$/i.test(track.art)?'image/jpeg':'image/webp'}]})}catch{}
 if(focusPanel==='queue')queuePanel()
 if(focusPanel==='lyrics')lyricsPanel(current)
 if(focusPanel==='details'&&panelId===current)details(current)
 syncPlaying()
}
function mixlist(arr){let out=arr.slice();for(let i=out.length-1;i>0;i--){let k=Math.floor(Math.random()*(i+1));[out[i],out[k]]=[out[k],out[i]]}return out}
function configureQueue(which,id,doMix=false){
 queueSeen.clear();cancelNextGroup();regular=[...new Set(which)];if(!regular.includes(id))regular.unshift(id)
 shuffle=doMix;queue=doMix?[id,...mixlist(regular.filter(k=>k!==id))]:regular.slice()
}
function setShuffle(){clearSample();shuffle=!shuffle;queue=shuffle?[current,...mixlist(regular.filter(k=>k!==current))]:regular.slice();updateBatch();syncPlaying();if(focusPanel==='queue')queuePanel();inform(shuffle?'已開啟隨機播放':'已恢復原順序')}
function progress(x=playerTime(),instant=false){
 const el=$('seek')
 if(didSeek)x=+el.value
 else el.value=x
 el.style.setProperty('--progress',(100*el.value/el.max)+'%');$('current').textContent=fmt(el.value)
 lyricTick(x,instant||didSeek)
}
let sampler=null
function clearSample(){
 sampler=null;$('scan').hidden=true
}
function glimpse(i){
 if(!sampler)return
 if(i<0)i=0
 if(i>=sampler.ids.length){journal.finish();clearSample();A.pause();A.currentTime=0;started=false;return}
 const id=sampler.ids[i],s=byId[id]
 sampler.at=i;sampler.until=s.hook+s.span
 configureQueue(sampler.ids,id)
 start(id,s.hook,true,true)
 $('scan').innerHTML='<div><span>精華串聽 · '+(i+1)+' / '+sampler.ids.length+'</span><strong>'+e(s.title)+'</strong></div>'+pill('complete','','聽整首',id,'')+btn('skip','next','下一首精華')+btn('endSample','close','關閉串聽')
 $('scan').hidden=false
}
// One user-activated audio element serves the whole queue, including background
// transitions. Keep the next file in memory only while it is actually needed.
let warm=null,objectURL='',pendingSeek=null,stalledTimer,attempt=0,failures=0
let awaitingNetwork=false,blocked=false,waitingForEnd=false,intendPlay=false
function upcoming(){
 if(sampler)return sampler.ids[sampler.at+1]
 if(repeat===2)return current
 return queue[queue.indexOf(current)+1]||(repeat?queue[0]:null)
}
function discardWarm(){
 warm?.controller.abort()
 warm=null
}
async function warmNext(){
 if(supportsFiles()){prefetchGroup();return}
 if(sampler||!isPlaying()||A.seeking||!Number.isFinite(A.duration)||A.duration-A.currentTime>18||
    typeof fetch!=='function'||typeof AbortController==='undefined'||!URL.createObjectURL||
    navigator.connection?.saveData||navigator.onLine===false)return
 const next=upcoming()
 if(!next)return
 const url=playbackURL(version(byId[next]))
 if(warm?.url===url)return
 discardWarm()
 const slot=warm={url,controller:new AbortController()}
 try{
  const resp=await fetch(url,{signal:slot.controller.signal,cache:'force-cache',mode:'same-origin'})
  if(resp.status!==200||Number(resp.headers.get('Content-Length'))>5000000)return
  const file=await resp.blob()
  if(warm===slot && file.size>1000 && file.size<=5000000 && file.type.startsWith('audio/'))slot.file=file
 }catch{} // The normal URL remains available if prefetching isn't supported.
}
function playbackHint(message=''){
 $('reconnect').textContent=message
 $('reconnect').hidden=!message
}
function pauseCurrent(){
 if(loading){loading.auto=false;syncPlaying()}
 waitingForEnd=intendPlay=awaitingNetwork=blocked=false
 clearTimeout(stalledTimer);playbackHint();A.pause()
}
function playCurrent(){
 intendPlay=true
 const tok=busy
 blocked=false;awaitingNetwork=false;playbackHint()
 const rejected=err=>{
  if(tok!==busy||err.name==='AbortError')return
  if(err.name==='NotAllowedError'){
   blocked=true
   playbackHint('點一下繼續播放 · '+track.title)
   syncPlaying()
  }else if(A.error)mediaFailure()
  else playbackHint('暫時無法播放，點一下重試')
 }
 try{A.play()?.catch(rejected)}catch(err){rejected(err)}
}
// On phones, let the native player decode a batch without relying on an
// "ended" callback between songs while a background tab is suspended.
const supportsFiles=()=>typeof fetch==='function'&&typeof AbortController!=='undefined'&&!!URL.createObjectURL&&'seekable' in A
let background=read('background',(navigator.maxTouchPoints>0||innerWidth<=824)&&!navigator.connection?.saveData)
let loading=null,warmGroup=null,queueSeen=new Set()
function batchFor(id){
 const index=queue.indexOf(id),result=[id]
 if(background&&!sampler&&repeat!==2&&index>=0){
  for(let j=1;j<Math.min(queue.length,9);j++){
   if(index+j>=queue.length&&!repeat)break
   result.push(queue[(index+j)%queue.length])
  }
 }
 return result.map(key=>({id:key,...version(byId[key])}))
}
function cancelLoaded(){
 loading?.ctl.abort()
 loading=null
 $('loadingSongs').hidden=true
}
function cancelNextGroup(){
 warmGroup?.ctl.abort();warmGroup=null
}
function showLoad(done,n){
 $('loadingSongs').hidden=false
 $('loadingSongs').textContent=n>1?'準備背景連播 · '+done+' / '+n:'載入歌曲中…'
}
function prepareGroup(id){
 const items=batchFor(id),ctl=new AbortController(),key=items.map(playbackURL).join('|')
 const slot={key,ctl,items,ready:0}
 const timeout=setTimeout(()=>ctl.abort(),22000)
 slot.promise=loadSongs(items,ctl,(done,total)=>{
  slot.ready=done
  if(loading===slot)showLoad(done,total)
 }).catch(()=>null).then(data=>{clearTimeout(timeout);return data})
 return slot
}
function prefetchGroup(){
 if(!isPlaying()||A.seeking||sampler||navigator.onLine===false||navigator.connection?.saveData||
   !Number.isFinite(A.duration)||A.duration-A.currentTime>(background?32:18))return
 const next=upcoming()
 if(!next||warmGroup)return
 warmGroup=prepareGroup(next)
}
function readGroup(v,offset,auto){
 const key=batchFor(current).map(playbackURL).join('|')
 if(warmGroup?.key!==key)cancelNextGroup()
 const slot=loading=warmGroup||prepareGroup(current)
 warmGroup=null
 slot.auto=auto;slot.offset=offset
 A.pause();intendPlay=auto
 showLoad(slot.ready,slot.items.length)
 syncPlaying()
 slot.promise.then(result=>{
  if(loading!==slot)return
  cancelLoaded()
  if(!started)return
  attachSource(v,slot.offset,slot.auto,result)
  progress(slot.offset);syncPlaying()
 })
}
function attachSource(v,offset,auto,data){
 const old=objectURL
 objectURL=''
 if(data?.blob)try{objectURL=URL.createObjectURL(data.blob)}catch{}
 chapters=objectURL&&data?.ids?.length>1?data:null
 pendingSeek=offset>0?offset:null
 A.preload='auto'
 A.src=objectURL||playbackURL(v)
 if(old)URL.revokeObjectURL(old)
 if(pendingSeek!==null)try{A.currentTime=pendingSeek}catch{}
 if(auto)playCurrent()
}
function changeSource(v,offset,auto){
 ++busy;clearTimeout(stalledTimer);cancelLoaded()
 awaitingNetwork=blocked=false;waitingForEnd=false;playbackHint()
 chapters=null
 if(supportsFiles()&&attempt===0){
  discardWarm();readGroup(v,offset,auto)
 }else{
  const file=warm?.url===playbackURL(v)?warm.file:null
  discardWarm();cancelNextGroup()
  attachSource(v,offset,auto,file?{blob:file}:null)
 }
}
function updateBatch(){
 if(!started||sampler)return
 cancelNextGroup()
 const ids=chapters?.ids.slice(chapters.at)
 const next=batchFor(current)
 if(loading||ids&&!ids.every((id,i)=>id===next[i]?.id)||!chapters&&background&&next.length>1){
  const time=playerTime(),auto=isPlaying()
  if(!loading)journal.sample(true)
  changeSource(version(track),time,auto)
 }
}
function playerTime(){return loading?loading.offset:clock.currentTime||0}
function enterChapter(){
 if(loading||!chapters||!started)return
 const g=chapters
 let target=g.at
 while(target+1<g.starts.length&&A.currentTime>=g.starts[target+1])target++
 if(target===g.at)return
 // A returning tab can cross several song boundaries between two events.
 // Clip played ranges to each track even if the screen was off for minutes.
 while(g.at<target){
  journal.finish(true)
  g.at++
  current=g.ids[g.at];track=byId[current]
  const origin=queueSeen.has(current)?'loop':'auto'
  queueSeen.add(current)
  journal.prepare(current,version(track),false,null,origin)
  journal.playing(true,A.currentTime-g.starts[g.at])
  hist=hist.filter(k=>k!==current)
 }
 save('history',hist);save('current',current)
 if(onHistory()||onStats())draw()
 showNow();progress();mediaPosition()
}
function setBackground(){
 background=!background;save('background',background)
 updateBatch()
 if(focusPanel==='queue')queuePanel()
 inform(background?'背景連播已開啟，請保留此分頁':'已改為逐首載入')
}
function start(id,offset=0,auto=true,clip=false,resume=null,recovering=false,origin='manual'){
 if(!byId[id])return
 journal.finish(false,recovering?'error':origin==='auto'||origin==='loop'||!isPlaying()?'':'skip')
 if(origin==='auto'&&queueSeen.has(id))origin='loop'
 if(origin==='manual')queueSeen.clear()
 queueSeen.add(id)
 if(!clip)clearSample()
 if(!recovering)failures=0
 current=id;track=byId[id]
 if(!queue.includes(id))configureQueue(visible,id)
 const v=version(track)
 attempt=0;didSeek=false;started=true
 journal.prepare(id,v,clip,resume,resume?'resume':offset>0?'hook':origin)
 changeSource(v,offset,auto)
 save('current',id)
 showNow();progress(offset)
}
function recover(){
 const offset=journal.live?.pos??pendingSeek??(sampler?track.hook:0)
 if(A.error||awaitingNetwork||!A.src){
  attempt=0;failures=0
  changeSource(version(track),offset,true)
 }else playCurrent()
}
function mediaFailure(){
 if(!intendPlay||blocked||awaitingNetwork||!started||A.error?.code===1)return
 clearTimeout(stalledTimer)
 if(navigator.onLine===false){
  awaitingNetwork=true
  playbackHint('網路已中斷 · 點一下重試')
  return
 }
 const tok=busy
 if(attempt++===0){
  const pos=journal.live?.pos??pendingSeek??(sampler?track.hook:0)
  changeSource(version(track),pos,true)
  return
 }
 const next=upcoming()
 if(next&&next!==current&&!sampler&&++failures<Math.min(3,queue.length)){
  inform('無法載入「'+track.title+'」，接著播下一首')
  if(tok===busy)start(next,0,true,false,null,true,'auto')
 }else{
  playbackHint('無法載入「'+track.title+'」 · 點一下重試')
  syncPlaying()
 }
}
function watchStall(){
 clearTimeout(stalledTimer)
 const tok=busy,at=A.currentTime
 stalledTimer=setTimeout(()=>{
  if(tok===busy&&isPlaying()&&!A.seeking&&A.currentTime===at&&A.readyState<3)mediaFailure()
 },12000)
}
function toggle(){
 if(!started){start(current);return}
 if(loading){loading.auto=!loading.auto;intendPlay=loading.auto;syncPlaying();return}
 if(A.error||awaitingNetwork||blocked){recover();return}
 if(A.paused)playCurrent()
 else pauseCurrent()
}
function advance(by,ended=false){
 if(sampler){glimpse(sampler.at+by);return}
 if(ended&&repeat===2)return start(current,0,true,false,null,false,'loop')
 let i=queue.indexOf(current)+by
 if(ended&&i>=queue.length&&!repeat){
  A.pause();chapters=null;A.currentTime=0;started=false;progress(0);syncPlaying();return
 }
 start(queue[(i+queue.length)%queue.length],0,true,false,null,false,ended?'auto':'manual')
}
function seekTo(t,andPlay=false){
 const pos=Math.min(version(track).len,Math.max(0,t))
 if(!started||sampler){start(current,pos);return}
 if(loading){loading.offset=pos;if(andPlay)loading.auto=true;progress(pos,true);syncPlaying();return}
 journal.seek()
 if(!objectURL&&supportsFiles()){
  attempt=0;changeSource(version(track),pos,andPlay||isPlaying())
 }else{
  const actual=pos+(chapters?chapters.starts[chapters.at]:0)
  pendingSeek=A.readyState?null:actual
  try{A.currentTime=actual}catch{}
  if(andPlay&&A.paused)toggle()
 }
 progress(pos,true);syncWordFrame()
}
function finishTrack(){
 if(loading||!started||!waitingForEnd||!A.ended||A.seeking)return
 enterChapter()
 waitingForEnd=false
 journal.finish(true)
 advance(1,true)
 if(onHistory()||onStats())draw()
}
function mediaPosition(){
 if(loading||!navigator.mediaSession||!Number.isFinite(clock.duration)||clock.duration<=0)return
 try{navigator.mediaSession.setPositionState({duration:clock.duration,playbackRate:A.playbackRate,position:Math.max(0,Math.min(clock.duration,playerTime()))})}catch{}
}
function setVolume(){let v=A.muted?0:A.volume;$('volume').value=v;$('volume').style.setProperty('--progress',v*100+'%');$('mute').innerHTML=ico(v?'volume':'silent');$('mute').title=v?'靜音':'取消靜音'}
A.addEventListener('loadedmetadata',()=>{
 if(loading)return
 if(pendingSeek!==null){
  const pos=pendingSeek;pendingSeek=null
  if(Math.abs(A.currentTime-pos)>.15)try{A.currentTime=pos}catch{}
 }
 mediaPosition()
})
A.addEventListener('playing',()=>{
 if(loading||A.paused||A.ended)return
 clearTimeout(stalledTimer);failures=0;waitingForEnd=true
 blocked=awaitingNetwork=false;playbackHint()
 if(journal.playing()){
  hist=hist.filter(k=>k!==current)
  save('history',hist)
  if(onHistory())draw()
 }
 mediaPosition();syncPlaying();refreshHistory();if(onStats())drawStats()
})
A.addEventListener('play',syncPlaying)
A.addEventListener('pause',()=>{
 if(loading||!A.paused)return
 enterChapter()
 if(!didSeek&&!A.seeking)lyricTick(playerTime(),true)
 if(!A.ended&&!A.error)intendPlay=false
 clearTimeout(stalledTimer)
 journal.sample(true)
 mediaPosition();syncPlaying();refreshHistory();if(onStats())drawStats()
})
A.addEventListener('ended',finishTrack)
A.addEventListener('error',()=>{if(!loading&&A.error)mediaFailure()})
A.addEventListener('waiting',watchStall)
A.addEventListener('stalled',watchStall)
A.addEventListener('seeking',()=>{journal.seek();stopWordFrame()})
A.addEventListener('seeked',()=>{
 if(loading||A.seeking)return
 enterChapter();mediaPosition();progress(undefined,true);syncWordFrame()
 journal.sample(true);refreshHistory()
})
A.addEventListener('timeupdate',()=>{
 if(loading||!started)return
 enterChapter()
 if(!didSeek&&!A.seeking)progress()
 if(journal.sample())refreshHistory()
 if(sampler&&A.currentTime>=sampler.until&&!A.seeking&&isPlaying())glimpse(sampler.at+1)
 else if(A.ended)finishTrack()
 else warmNext()
})
function resumePage(){
 if(loading)return
 enterChapter()
 if(A.ended)finishTrack()
 else if(intendPlay&&awaitingNetwork&&navigator.onLine!==false)recover()
 else{progress(undefined,true);syncPlaying();mediaPosition()}
}
function savePlayback(){if(!loading){enterChapter();journal.sample(true)}}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){didSeek=false;stopWordFrame();savePlayback();audience.flush(true)}
 else{resumePage();if(onStats()&&reach==='site')loadShared(true)}
})
window.addEventListener('pagehide',()=>{didSeek=false;savePlayback();stopWordFrame();audience.flush(true)})
window.addEventListener('pageshow',resumePage)
window.addEventListener('online',()=>{if(intendPlay&&awaitingNetwork)recover()})
$('seek').addEventListener('input',()=>{didSeek=true;stopWordFrame();progress()})
$('seek').addEventListener('change',ev=>{didSeek=false;seekTo(+ev.target.value)})
$('seek').addEventListener('pointercancel',()=>{didSeek=false;progress(undefined,true);syncWordFrame()})
$('volume').addEventListener('input',ev=>{A.muted=false;A.volume=Number(ev.target.value);save('volume',A.volume);setVolume()})
try{A.volume=read('volume',.8)}catch{}setVolume()
if('mediaSession' in navigator)for(let [action,handler] of Object.entries({play:()=>!isPlaying()&&toggle(),pause:pauseCurrent,nexttrack:()=>advance(1),previoustrack:()=>advance(-1),seekto:d=>seekTo(d.seekTime),seekbackward:d=>seekTo(playerTime()-(d.seekOffset||10)),seekforward:d=>seekTo(playerTime()+(d.seekOffset||10))}))try{navigator.mediaSession.setActionHandler(action,details=>{enterChapter();handler(details)})}catch{}
function closePopup(){$('popup').hidden=true}
function popup(anchor,content){
 const pp=$('popup');pp.innerHTML=content;pp.hidden=false
 let r=anchor.getBoundingClientRect(),w=pp.offsetWidth,h=pp.offsetHeight
 pp.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w+(r.width<46?15:0)))+'px';pp.style.top=Math.max(8,(r.bottom+h+10<innerHeight-68||r.top<h+6)?Math.min(r.bottom+5,innerHeight-h-8):r.top-h-5)+'px'
}
function closePanel(){
 resetWords()
 focusPanel='';panelId='';$('panel').hidden=true;$('overlay').hidden=true;$('panel').innerHTML='';$('panel').className='';document.body.style.overflow='';closePopup()
}
function panel(key,title,html,id=''){
 resetWords()
 document.body.classList.remove('open');$('panel').className='';$('panel').hidden=false;$('overlay').hidden=false;document.body.style.overflow='hidden';focusPanel=key;panelId=id
 $('panel').innerHTML='<div class="panelhead"><h2>'+e(title)+'</h2>'+btn('close','close','關閉')+'</div><div class="panelbody" id="lyricbody">'+html+'</div>'
}
function queuePanel(){
 let h='<div class="subhead" style="margin-top:0">目前清單 · '+queue.length+' 首'+pill('locate','','定位播放中','','flat')+'</div>'
 h+='<div class="qcontrols">'+pill('shuffle','shuffle',shuffle?'隨機中':'隨機','',shuffle?'pill active':'pill')+pill('repeat',repeat===2?'one':'repeat',['播完停止','清單循環','單曲循環'][repeat],'',repeat?'pill active':'pill')+pill('lyrics','mic','歌詞',current,'pill')+'</div>'
 h+='<button data-act="background" class="bgMode" aria-pressed="'+background+'"><span>背景連播<small>'+(background?'每次預載最多 9 首，可切到其他 App':'逐首載入，減少預載流量')+'</small></span><i></i></button>'
 panel('queue','播放佇列',h+queue.map(id=>{let s=byId[id];return `<div class="qrow ${id===current?'cur':''}" data-act="queued" data-id="${id}"><img src="${s.art}" alt="">${ti(s,false)}${id===current?eq:fmt(version(s).len)}${id===current?'<i style="width:30px"></i>':btn('dequeue','close','移出佇列','ib',id)}</div>`}).join(''))
}
const offsets=read('lyricOffsets',{})
// A correction made against the old estimates would skew a newly aligned take.
// Keep each former value available, and leave unchanged recordings alone.
const alignedWords=window.SR_ALIGNMENT||{}
if(!offsets._vocal19&&window.SR_ALIGNMENT){
 const prior={}
 for(const url of Object.keys(alignedWords))if(url in offsets){prior[url]=offsets[url];delete offsets[url]}
 offsets._vocal19=prior;save('lyricOffsets',offsets)
}
let unplaced=new Set(),wordEnds={},lastPosition=-1
function timingLabel(s,v){
 const map=alignedWords[v.url]
 if(v.times)return '逐行同步'
 if(map?.skip.length)return '部分同步'
 if(map)return map.pair?'對照同步':'人聲對齊'
 return /^nn(?:6[4-9]|[7-9][0-9]|1[0-3][0-9]|14[0-4])$/.test(s.id)?'節拍同步':'估算同步'
}
let follow=true,wordTimes=[],wordVersion=null
// Read the actual media clock on each visible frame. A phone may deliver
// timeupdate only a few times a second, or skip entire songs while asleep.
let wordFrame=null
function canTrackWords(){
 return focusPanel==='lyrics'&&panelId===current&&wordTimes.length&&started&&
  !document.hidden&&!loading&&!didSeek&&!A.seeking&&!A.paused&&!A.ended&&!A.error&&
  A.readyState>=2&&typeof requestAnimationFrame==='function'
}
function stopWordFrame(){
 if(wordFrame!==null)cancelAnimationFrame(wordFrame)
 wordFrame=null
}
function syncWordFrame(){
 if(!canTrackWords()){stopWordFrame();return}
 if(wordFrame===null)wordFrame=requestAnimationFrame(trackWords)
}
function trackWords(){
 wordFrame=null
 if(!canTrackWords())return
 // A chapter change rebuilds the lyric panel and may already schedule a frame.
 if(chapters&&chapters.at+1<chapters.starts.length&&A.currentTime>=chapters.starts[chapters.at+1])enterChapter()
 lyricTick(playerTime())
 syncWordFrame()
}
function resetWords(){
 stopWordFrame()
 follow=true;activeLine=-1;wordTimes=[];wordVersion=null
 unplaced=new Set();wordEnds={};lastPosition=-1
 $('lyricsKey').setAttribute('aria-expanded','false')
}
function lyricTick(x,force=false){
 if(focusPanel!=='lyrics'||panelId!==current||!wordTimes.length)return
 const lines=wordVersion.lyrics
 let idx=lastCue(wordTimes,x+.001)
 while(idx>=0&&(unplaced.has(idx)||(!lines[idx][0]&&!lines[idx][1])))idx--
 // Silence removes the highlight without jumping to the top of the panel.
 const position=idx
 if(x>=wordEnds[idx])idx=-1
 if(idx===activeLine&&position===lastPosition&&!force)return
 const adjacent=idx>lastPosition&&idx-lastPosition<=2
 const moved=position!==lastPosition
 lastPosition=position
 const line=$('ln'+idx),body=$('lyricbody')
 if(idx!==activeLine){
  const prev=$('ln'+activeLine)
  if(prev){prev.classList.remove('on');prev.removeAttribute('aria-current')}
  activeLine=idx
  if(line){line.classList.add('on');line.setAttribute('aria-current','true')}
 }
 if(!follow||!body||(!moved&&!force))return
 const anchor=line||$('ln'+position)
 const target=anchor?body.scrollTop+anchor.getBoundingClientRect().top-body.getBoundingClientRect().top+anchor.offsetHeight/2-body.clientHeight*.43:0
 const smooth=adjacent&&!force&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches
 body.scrollTo({top:Math.max(0,target),behavior:smooth?'smooth':'auto'})
}
function followWords(){
 follow=true
 if($('backToLine'))$('backToLine').hidden=true
 lyricTick(playerTime(),true)
}
function arrangeWords(){
 const v=wordVersion
 const delta=Number(offsets[v.url])||0
 const base=v.times||window.SR_CUES?.[v.url]||[]
 const map=alignedWords[v.url]
 unplaced=new Set(map?.skip||[])
 wordEnds=Object.fromEntries(Object.entries(v.ends||map?.ends||{}).map(([i,t])=>[i,t+delta]))
 wordTimes=base.map(t=>t+delta)
 wordTimes.forEach((t,i)=>{const line=$('ln'+i);if(line&&!unplaced.has(i))line.dataset.v=String(Math.max(0,Math.min(v.len-.1,t)))})
 if($('lag'))$('lag').textContent=(delta>0?'+':'')+delta.toFixed(1)+' 秒'
}
function shiftWords(by){
 if(!wordVersion)return
 const key=wordVersion.url
 offsets[key]=by?Math.max(-15,Math.min(15,Math.round(((Number(offsets[key])||0)+by)*10)/10)):0
 save('lyricOffsets',offsets)
 arrangeWords();followWords()
}
function lyricsPanel(id){
 const s=byId[id],v=version(s),lines=v.lyrics||[],times=v.times||window.SR_CUES?.[v.url]
 const english=s.kind==='英語'
 const timed=!!lines.length&&times?.length===lines.length
 const skipped=new Set(alignedWords[v.url]?.skip||[])
 let hasLine=false
 const rows=lines.map(([a,b],i)=>{
  const row=(english?'<span lang="en">'+e(a)+'</span>':e(a))+(b?'<small lang="zh-Hant">'+e(b)+'</small>':'')
  if(skipped.has(i))return '<div class="lyricline unplaced">'+row+'</div>'
  if(!a&&!b){
   if(!hasLine)return ''
   hasLine=false;return '<div class="verseBreak" aria-hidden="true"></div>'
  }
  hasLine=true
  const tag=timed?'button':'div'
  return `<${tag} id="ln${i}" class="lyricline" ${timed?'data-act="line" data-id="'+id+'" data-v="'+times[i]+'"':''}>${row}</${tag}>`
 }).join('')
 const empty=s.kind==='器樂'||/配樂/.test(v.label)?'這個版本為純音樂。':'目前沒有這個版本的歌詞。'
 const book=s.record==='party'?partyBook:s.album&&!s.record?'<a class="flat" target="_blank" rel="noopener" href="books/'+albumPage(s)+'.pdf">完整歌詞本與舞步</a>':''
 panel('lyrics',s.title+' · 歌詞',lines.length?'<div class="lines">'+rows+book+'</div>':'<p class="dim">'+empty+'</p>'+book,id)
 wordVersion=v
 $('lyricsKey').setAttribute('aria-expanded','true')
 const pane=$('panel'),body=$('lyricbody')
 pane.classList.add('words')
 if(english)pane.classList.add('english')
 if(skipped.size){
  pane.querySelector('.panelhead h2')?.insertAdjacentHTML('afterend','<button id="fullWords" data-act="fullWords" aria-pressed="false">看全文</button>')
  body.insertAdjacentHTML('afterbegin','<div class="unplaced note">淡色歌詞未能對應錄音，播放時會略過。</div>')
 }
 pane.style.setProperty('--sleeve-art','url("'+s.art+'")')
 body.insertAdjacentHTML('beforebegin','<div class="wordInfo"><button class="songInfo" data-act="details" data-id="'+id+'"><img alt="" src="'+s.art+'"><span>'+e(v.label)+'<small>'+
  (timed?(english?'英中同步':timingLabel(s,v))+' · 點句跳播':'歌曲資訊')+'</small></span></button>'+
  (timed?'<div class="adjust">'+pill('align','','−','','step','-0.2')+'<button id="lag" data-act="align" data-v="0" aria-label="重設歌詞時間" title="重設歌詞時間"></button>'+pill('align','','＋','','step','0.2')+'</div>':'')+'</div>')
 if(!timed)return
 body.insertAdjacentHTML('afterend','<button id="backToLine" data-act="follow" hidden>'+ico('bars')+'回到這句</button>')
 all('.adjust .step').forEach((b,i)=>{b.title=i?'歌詞延後 0.2 秒':'歌詞提早 0.2 秒';b.setAttribute('aria-label',b.title)})
 const browse=()=>{
  if(panelId!==current)return
  follow=false;$('backToLine').hidden=false
 }
 body.addEventListener('touchmove',browse,{passive:true})
 body.addEventListener('wheel',browse,{passive:true})
 body.addEventListener('keydown',ev=>{if(['PageDown','PageUp','ArrowUp','ArrowDown','Home','End'].includes(ev.key))browse()})
 arrangeWords()
 if(id===current){lyricTick(didSeek?+$('seek').value:playerTime(),true);syncWordFrame()}
}
function download(s){const v=version(s),ext=v.url.split('.').pop();return `<a download="${e(s.title+'_'+v.label)}.${ext}" href="${e(playbackURL(v))}">${ico('download')}下載 ${ext.toUpperCase()}</a>`}
function details(id){
 const s=byId[id],v=version(s)
 let detailsHtml=`<div class="details"><img class="art" src="${s.art}" alt="${s.title}封面"><div class="subhead"><h2 style="color:white">${e(s.title)}</h2>${heart(id)}</div><div class="subtitle">${e(getSub(s))} · ${e(s.genre)} · ${fmt(v.len)}</div><div class="actions">${pill('listen',current===id&&isPlaying()?'pause':'play',current===id&&isPlaying()?'暫停':'播放',id,'primary')}${v.lyrics?.length?pill('lyrics','mic','歌詞',id):''}${s.mv&&!versionIdx(s)?pill('movie','movie','MV',s.mv):''}${btn('menu','more','更多','ib',id)}</div>${s.story?'<p>'+e(s.story)+'</p>':''}`
 if(s.versions.length>1)detailsHtml+='<div class="subhead soft">版本</div>'+s.versions.map((z,i)=>`<button class="playlistsel ${v===z?'activeText':''}" data-act="pick" data-id="${id}" data-v="${i}">${ico(v===z?'check':'play')}${e(z.label)}<span class="dim" style="margin-left:auto">${fmt(z.len)}</span></button>`).join('')
 const other=byId[counterpart[id]]
 if(other)detailsHtml+=pill('counterpart','play',(other.kind==='英語'?'聽英文版':'聽中文版')+' · '+other.title,other.id,'playlistsel otherTake')
 if(s.record)detailsHtml+='<div class="subhead soft">'+e(s.album)+' · '+String(s.track).padStart(2,'0')+'</div><div class="actions">'+(s.hook?pill('hook','play','從精華聽',id):'')+pill('nav','album','專輯',s.record)+'</div>'
 else if(s.album)detailsHtml+='<div class="subhead soft">'+e(s.album)+' · '+String(s.track).padStart(2,'0')+'</div><p>'+e(s.move)+'</p><div class="actions">'+pill('hook','play','從副歌聽',id)+pill('nav','album','專輯',albumPage(s))+'</div><a class="playlistsel" href="books/'+albumPage(s)+'.pdf" target="_blank" rel="noopener">'+ico('file')+'中韓歌詞本與舞步</a>'
 detailsHtml+=download(s).replace('<a ','<a class="playlistsel" ')+pill('add','add','加入播放清單',id,'playlistsel')
 panel('details','歌曲資訊',detailsHtml+'</div>',id)
}
function playVideo(id){clearSample();
 let v=media.find(x=>x.id===id);if(!v)return;pauseCurrent();closePanel();document.body.classList.remove('open')
 focusPanel='movie';panelId=id;$('panel').hidden=false;$('overlay').hidden=false;document.body.style.overflow='hidden';$('panel').className='movie'
 $('panel').innerHTML='<div class="panelhead"><h2>'+e(v.title)+'</h2>'+btn('close','close','關閉')+'</div><video autoplay controls playsinline preload="metadata" aria-label="'+e(v.title)+'" src="mv/'+v.id+'.mp4"></video>'
 if(window.CHAPTERS?.[id]){
  const album=id==='sampler'?'soran':id, songs=playlists.find(p=>p.key===album).tracks
  const video=$('panel').querySelector('video'), marks=window.CHAPTERS[id]
  const bar=document.createElement('div')
  bar.className='clips'
  bar.innerHTML=btn('clipback','prev','上一段')+'<button class="listenfull" data-act="clipgo"><span class="cliplabel"></span><span>聽完整歌曲</span></button>'+btn('clipnext','next','下一段')
  $('panel').append(bar)
  const go=bar.querySelector('.listenfull')
  const show=()=>{
   let idx=Math.max(0,lastCue(marks,video.currentTime+.015))
   if(go.dataset.id!==songs[idx]){
    go.dataset.id=songs[idx]
    go.querySelector('.cliplabel').textContent=String(idx+1).padStart(2,'0')+'  '+byId[songs[idx]].title
   }
  }
  video.addEventListener('timeupdate',show)
  video.addEventListener('seeked',show)
  show()
 }
}
function addPanel(id){
 let act=pill('create','plus','新增播放清單',id,'playlistsel')
 panel('add','加入播放清單',act+custom.map(l=>pill('additem',l.tracks.includes(id)?'check':'add',l.name,id,'playlistsel',l.key)).join(''),id)
}
function collectionForm(id='',update=false){
 let l=update?group():null
 panel('make',l?'編輯播放清單':'新增播放清單',`<form id="plform"><label>清單名稱<input name="title" required maxlength="28" placeholder="輸入名稱" autocomplete="off" value="${e(l?.name)}"></label><button type="submit" class="primary">${l?'儲存':'建立清單'}</button></form>${l?pill('deletelist','trash','刪除播放清單',id,'playlistsel'):''}`)
 let form=$('plform');form.elements.title.focus();form.onsubmit=ev=>{
  ev.preventDefault();let name=form.elements.title.value.trim();if(!name)return
  let item=l||{key:'p'+Date.now(),name,tracks:byId[id]?[id]:[]};if(l)l.name=name;else custom.push(item);save('playlists',custom);closePanel()
  if(!byId[id]){enter(item.key);if(!l)pickPanel()}else{draw();inform('已加入「'+name+'」')}
 }
}
function pickPanel(){
 let l=group();panel('picklist','編輯清單歌曲',pill('close','check','完成','','primary')+'<div class="subhead">選取歌曲</div>'+S.map(s=>`<button class="qrow" style="width:100%" data-act="toggleItem" data-id="${s.id}"><img src="${s.art}" alt="">${ti(s,false)}<i class="activeText">${ico(l.tracks.includes(s.id)?'check':'plus')}</i></button>`).join(''))
}
function changeItem(l,id){l.tracks=l.tracks.includes(id)?l.tracks.filter(k=>k!==id):l.tracks.concat(id);save('playlists',custom);draw()}
function toggleHeart(id){
 const yes=fav.includes(id);fav=yes?fav.filter(x=>x!==id):[id,...fav];save('fav',fav);all('.heart[data-id="'+id+'"]').forEach(h=>h.outerHTML=heart(id))
 if(page==='fav')draw()
 inform(yes?'已從收藏移除':'已加入我的收藏')
}
function act(action,id,v,b){
 enterChapter()
 switch(action){
 case 'sample':{const ids=visible.filter(k=>byId[k].span);if(ids.length){sampler={ids};glimpse(0)}break}
 case 'complete':start(id);break
 case 'skip':if(sampler)glimpse((sampler.at+1)%sampler.ids.length);break
 case 'endSample':cancelLoaded();journal.finish();clearSample();pauseCurrent();started=false;break
 case 'home':case 'clear':enter('home');break
 case 'nav':enter(id);break
 case 'counterpart':{
  const other=byId[id]
  if(!other||counterpart[panelId]!==id)break
  enter(other.record);configureQueue(visible,id);start(id);break
 }
 case 'search':document.body.classList.add('open');$('search').focus();break
 case 'hamb':document.body.classList.toggle('open');break
 case 'info':panel('info','關於 Soundroom','<p>Soundroom 是一座原創音樂庫。收錄英語、韓語、華語、古風和器樂作品，包含 AI 演唱、導唱與不同編曲。網站提供適合串流的音檔，下載格式依曲目顯示。</p><p>收藏、最近播放、自訂播放清單和選過的版本會保存在這個瀏覽器。清除網站資料會移除這些紀錄。</p><div class="subhead soft">鍵盤快捷鍵</div><p>空白鍵　播放或暫停<br>左右方向鍵　快退或快進 5 秒<br>斜線鍵　搜尋<br>Esc　關閉視窗</p>');break
 case 'kind':kind=id;draw();break
 case 'layout':view=id;save('view',id);draw();break
 case 'sort':popup(b,sortNames.map((k,i)=>pill('sortby',i===sort?'check':'',k,'',i===sort?'activeText':'',i)).join(''));break
 case 'sortby':sort=+v;draw();break
 case 'allplay':case 'mix':{let u=action==='mix',id=visible[u?Math.floor(Math.random()*visible.length):0];if(!id)break;configureQueue(visible,id,u);start(id,0,true,false,null,false,'auto');break}
 case 'song':if(current===id&&started&&!sampler)toggle();else{configureQueue(visible,id,shuffle);start(id)}break
 case 'listen':if(sampler){start(id);break}if(current===id)toggle();else{configureQueue(visible,id,shuffle);start(id)}break
 case 'play':if(focusPanel==='movie')closePanel();toggle();break
 case 'reconnect':recover();break
 case 'prev':advance(-1);break
 case 'next':advance(1);break
 case 'shuffle':setShuffle();break
 case 'background':setBackground();break
 case 'repeat':repeat=(repeat+1)%3;save('repeat',repeat);updateBatch();syncPlaying();if(focusPanel==='queue')queuePanel();inform(['已關閉循環','清單循環','單曲循環'][repeat]);break
 case 'mute':if(!A.volume){A.muted=false;A.volume=.8}else A.muted=!A.muted;setVolume();break
 case 'fav':toggleHeart(id);break
 case 'lyrics':if(focusPanel==='lyrics'&&panelId===(id||current))closePanel();else lyricsPanel(id||current);break
 case 'hook':configureQueue(visible,id);start(id,byId[id].hook||0);break
 case 'fullWords':{
  const button=$('fullWords')
  const full=$('panel').classList.toggle('showAllWords')
  button.textContent=full?'只看同步':'看全文'
  button.setAttribute('aria-pressed',String(full))
  if(full){
   $('lyricbody').scrollTo({top:0,behavior:'auto'})
   if(panelId===current){follow=false;$('backToLine').hidden=false}
  }else if(panelId===current)followWords()
  else $('lyricbody').scrollTo({top:0,behavior:'auto'})
  break
 }
 case 'follow':followWords();break
 case 'align':shiftWords(+v);break
 case 'line':{
  if(current!==id||!started){configureQueue(visible,id);start(id,+v)}
  else seekTo(+v,true)
  followWords();lyricTick(+v,true);break
 }
 case 'details':details(id||current);break
 case 'clipgo':{
  const dest=albumPage(byId[id])
  const songs=playlists.find(p=>p.key===dest).tracks
  $('panel').querySelector('video')?.pause();enter(dest);configureQueue(songs,id);start(id);break
 }
 case 'clipback':case 'clipnext':{
  const video=$('panel').querySelector('video'),marks=window.CHAPTERS?.[panelId]
  if(video&&marks){
   let idx=Math.max(0,lastCue(marks,video.currentTime+.015))
   idx=(idx+(action==='clipnext'?1:-1)+marks.length)%marks.length
   video.currentTime=marks[idx]
   video.play().catch(()=>{})
  }
  break
 }
 case 'movie':playVideo(id);break
 case 'queuenext':{
 if(id===current){inform('目前正在播放這首歌');break}
 for(let list of [queue,regular]){let at=list.indexOf(id);if(at>=0)list.splice(at,1);list.splice(list.indexOf(current)+1,0,id)}updateBatch();inform('下一首播放「'+byId[id].title+'」');if(focusPanel==='queue')queuePanel();break}
 case 'queue':if(focusPanel==='queue')closePanel();else{queuePanel();$('panel').querySelector('.cur')?.scrollIntoView({block:'nearest'})}break
 case 'locate':$('panel').querySelector('.cur')?.scrollIntoView({block:'center'});break
 case 'queued':if(id===current)toggle();else start(id);break
 case 'dequeue':queue=queue.filter(x=>x!==id);regular=regular.filter(x=>x!==id);updateBatch();queuePanel();break
 case 'clearhist':panel('clearhist','清除最近播放','<p>只清除這個瀏覽器的播放紀錄，歌曲和收藏會保留。'+(sharedEndpoint?'已計入的全站匿名統計會保留。':'')+'</p>'+pill('confirmclear','trash','確認清除','','primary'));break
 case 'confirmclear':hist=[];save('history',[]);journal.clear();historyMode='all';closePanel();draw();break
 case 'scope':scope=id;drawStats();break
 case 'reach':reach=sharedEndpoint&&id==='site'?'site':'personal';drawStats();break
 case 'sharing':sharingPanel();break
 case 'stopSharing':sharingChoice(false);break
 case 'acceptSharing':sharingChoice(true);break
 case 'toggleShare':sharingChoice(!audience.enabled);break
 case 'syncStats':loadShared(true);if(onStats())drawStats();break
 case 'score':scorePanel(id);break
 case 'historyMode':historyMode=id;historyLimit=50;draw();break
 case 'moreHistory':historyLimit+=50;draw();break
 case 'replay':replay(id,+v);break
 case 'create':collectionForm(id);break
 case 'editlist':collectionForm(id,true);break
 case 'deletelist':panel('delete','刪除播放清單','<p>要移除「'+e(group().name)+'」嗎？所有歌曲都會保留在音樂庫。</p>'+pill('confirmdelete','trash','確認刪除',page,'primary'));break
 case 'confirmdelete':custom=custom.filter(l=>l.key!==id);save('playlists',custom);enter('home');break
 case 'picklist':pickPanel();break
 case 'toggleItem':changeItem(group(),id);b.querySelector('i').innerHTML=ico(group().tracks.includes(id)?'check':'plus');break
 case 'add':addPanel(id);break
 case 'additem':{let l=custom.find(l=>l.key===v);changeItem(l,id);closePanel();inform(l.tracks.includes(id)?'已加入「'+l.name+'」':'已從「'+l.name+'」移除');break}
 case 'removeitem':changeItem(group(),id);inform('已從清單移除');break
 case 'versions':popup(b,byId[id].versions.map((z,i)=>`<button data-act="pick" data-id="${id}" data-v="${i}" class="${i===versionIdx(byId[id])?'activeText':''}">${ico(i===versionIdx(byId[id])?'check':'play')}${e(z.label)}<b>${fmt(z.len)}</b></button>`).join(''));break
 case 'pick':pickVersion(id,+v);draw();configureQueue(visible,id,shuffle);start(id);break
 case 'menu':{
 const s=byId[id];let item=(a,i,t)=>pill(a,i,t,id,'')
 popup(b,item('details','album','歌曲資訊')+item('score','bars','歌曲吸引力')+(s.versions.length>1?item('versions','list','切換版本'):'')+(version(s).lyrics?.length?item('lyrics','mic','查看歌詞'):'')+(s.mv&&!versionIdx(s)?item('movie','movie','播放 MV'):'')+(s.hook?item('hook','play',s.record?'從精華聽':'從副歌聽'):'')+item('queuenext','queue','下一首播放')+item('add','add','加入播放清單')+(group()&&!group().pic&&!q?item('removeitem','trash','從清單移除'):'')+download(s));break
 }
 case 'close':closePanel();break
 }
}
document.addEventListener('click',ev=>{
 let b=ev.target.closest('[data-act]'),inPopup=$('popup').contains(ev.target)
 if(ev.target===$('overlay'))return closePanel()
 if(!b){if(!inPopup)closePopup();return}
 const rect=b.getBoundingClientRect()
 if(inPopup)closePopup();else if(!$('popup').hidden){closePopup();if(['sort','menu','versions'].includes(b.dataset.act)&&b===lastPop)return}
 let {act:a,id='',v=''}=b.dataset
 if(a==='sort'||a==='menu'||a==='versions')lastPop=b
 act(a,id,v,inPopup?{getBoundingClientRect:()=>rect}:b)
})
let lastPop
window.addEventListener('resize',()=>{if(follow&&focusPanel==='lyrics')followWords();closePopup();if(innerWidth>824)document.body.classList.remove('open')})
window.addEventListener('scroll',closePopup,{passive:true})
$('search').addEventListener('input',ev=>{q=ev.target.value.trim();kind='全部';sort=0;draw(true)})
$('search').addEventListener('keydown',ev=>{if(ev.key==='Enter'){document.body.classList.remove('open');ev.target.blur()}})
document.addEventListener('keydown',ev=>{
 if(ev.key==='Escape'){
  if(!$('popup').hidden)return closePopup()
  if(focusPanel)return closePanel()
  if(document.body.classList.contains('open')){document.body.classList.remove('open');return}
  if(q)enter('home');$('search').blur();return
 }
 if(ev.ctrlKey||ev.metaKey||ev.altKey||ev.target.matches('input,textarea,video,select')||focusPanel==='movie')return
 if(ev.key==='/'){ev.preventDefault();if(innerWidth<=824)document.body.classList.add('open');$('search').focus()}
 if(ev.code==='Space'&&!ev.target.closest('button,a')){ev.preventDefault();toggle()}
 if(ev.key==='ArrowRight'||ev.key==='ArrowLeft'){ev.preventDefault();seekTo(playerTime()+(ev.key==='ArrowRight'?5:-5))}
})
draw();if(albumKeys.includes(entry))configureQueue(visible,current);showNow();progress(0)
