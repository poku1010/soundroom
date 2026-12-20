import catalog from './countable.json' with {type:'json'}

const taipeiDay=now=>Math.floor((now+28800000)/86400000)
const status={open:0,pause:1,end:2,skip:3,error:-1}
const summary=`song,origin,COUNT(*) AS n,SUM(heard) AS amount,SUM(done) AS done,
 SUM(fast) AS fast,SUM(replay) AS replay,SUM(ten) AS ten,
 SUM(heard>=2500) AS quarter,SUM(heard>=5000) AS half,
 SUM(heard>=7500) AS threeq,SUM(heard>=9000) AS almost`
const savePlay=`INSERT INTO sr_plays(token,day,song,revision,origin,heard,ten,done,fast,replay,status,pending)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(token) DO UPDATE SET revision=excluded.revision,heard=excluded.heard,ten=excluded.ten,
 done=excluded.done,fast=excluded.fast,status=excluded.status,pending=excluded.pending
 WHERE excluded.revision>sr_plays.revision AND excluded.song=sr_plays.song
 AND excluded.origin=sr_plays.origin AND excluded.day=sr_plays.day
 AND excluded.heard>=sr_plays.heard AND sr_plays.status!=2`

function validate(row,now){
 if(!row||typeof row!=='object'||Array.isArray(row))return null
 const {token,day,rev,url,origin,heard,state,replay}=row
 const today=taipeiDay(now)
 if(typeof token!=='string'||!/^[a-f0-9]{32}$/.test(token)||
    !Number.isInteger(day)||day<today-29||day>today+1||
    !Number.isInteger(rev)||rev<1||rev>100000||
    typeof url!=='string'||!Object.hasOwn(catalog,url)||
    !['auto','manual'].includes(origin)||typeof replay!=='boolean'||
    typeof state!=='string'||!Object.hasOwn(status,state)||
    !Number.isInteger(heard)||heard<0||heard>10000)return null
 const [song,len]=catalog[url]
 const ten=heard*len>=10000*10000
 // Allow a coarse open checkpoint to expire if the browser is terminated.
 // Resumes update the same observation. No visitor identifiers are retained.
 return [token,day,song,rev,+(origin==='manual'),heard,+ten,
  +(state==='end'&&heard>=9000),+(state==='skip'&&(!ten||heard<1000)),
  +(origin==='manual'&&replay),status[state],
  state==='open'?Math.floor(now/300000)+2:0]
}
export async function submit(db,items,now=Date.now()){
 if(!Array.isArray(items)||!items.length||items.length>16)return false
 const values=items.map(item=>validate(item,now))
 if(values.some(row=>!row))return false
 const cutoff=taipeiDay(now)-29
 // Summarize old rows atomically on the next write after their retry window.
 // Old keys / partial plays cannot be replayed when their date has expired.
 await db.batch([
  ...values.map(row=>db.prepare(savePlay).bind(...row)),
  db.prepare(`INSERT INTO sr_daily(day,song,origin,n,amount,done,fast,replay,ten,quarter,half,threeq,almost)
   SELECT day,${summary} FROM sr_plays WHERE day<? AND status>=0 AND (heard>0 OR fast=1)
   GROUP BY day,song,origin`).bind(cutoff),
  db.prepare('DELETE FROM sr_plays WHERE day<?').bind(cutoff)
 ])
 return true
}

export async function totals(db,days=0,now=Date.now()){
 const from=days?taipeiDay(now)-days+1:0
 const q=`SELECT song,origin,SUM(n) AS n,SUM(amount) AS amount,SUM(done) AS done,
  SUM(fast) AS fast,SUM(replay) AS replay,SUM(ten) AS ten,SUM(quarter) AS quarter,
  SUM(half) AS half,SUM(threeq) AS threeq,SUM(almost) AS almost
  FROM (
    SELECT ${summary} FROM sr_plays
    WHERE day>=? AND pending<=? AND status>=0 AND (heard>0 OR fast=1) GROUP BY song,origin
    UNION ALL
    SELECT song,origin,n,amount,done,fast,replay,ten,quarter,half,threeq,almost
     FROM sr_daily WHERE day>=?
  ) GROUP BY song,origin`
 const result=await db.prepare(q).bind(from,Math.floor(now/300000),from).all()
 return result.results
}
