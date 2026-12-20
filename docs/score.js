'use strict';

/**
 * Rank songs from one device's journal, combining versions by song ID.
 * This measures listening behaviour, not a count of distinct listeners.
 * Every eligible play is one observation. Unknown origins and resumes are
 * included in n, but never inferred to be automatic, manual or replays.
 *
 * Raw points (bounded to 0–100) = 55 × mean coverage + 35 × done/n
 *                              − 15 × fast/n + 10 × manual replays/n.
 * Five neutral observations at 50 temper small samples. Keep songs with
 * fewer than five actual observations separate in the ranking. Retention is
 * the fraction hearing ≥10 seconds, then ≥25%, ≥50%, ≥75%, ≥90% of audio.
 * Neither seeks nor the final playhead position count as time heard.
 */
window.soundroomScores = function soundroomScores(songs, rows) {
  const bySong = new Map(songs.map(song => [song.id, []]))
  for (const row of rows) {
    if (!row || row.clip || row.active || row.interrupted || row.error ||
        row.origin === 'hook' || row.origin === 'loop' ||
        !Number.isFinite(row.len) || row.len <= 0 ||
        !Number.isFinite(row.ratio) || row.ratio < 0 || row.ratio > 1 + 1e-9) continue
    bySong.get(row.id)?.push(row)
  }

  const scores = songs.map(({id}) => {
    const plays = bySong.get(id)
    const n = plays.length
    let manual = 0, auto = 0, done = 0, fast = 0, replay = 0, total = 0
    const reached = [0, 0, 0, 0, 0]
    for (const row of plays) {
      const ratio = Math.min(1, row.ratio)
      const seconds = ratio * row.len
      total += ratio
      if (row.origin === 'manual') {
        manual++
        if (row.replay === true) replay++
      }
      if (row.origin === 'auto') auto++
      if (row.done === true) done++
      // A pause, an unknown exit or seeking to the end isn't a skip.
      if (row.skipped === true && !row.done && !row.ended &&
          (seconds < 10 || ratio < 0.10)) fast++
      if (seconds >= 10) reached[0]++
      if (ratio >= 0.25) reached[1]++
      if (ratio >= 0.50) reached[2]++
      if (ratio >= 0.75) reached[3]++
      if (ratio >= 0.90) reached[4]++
    }
    const half = reached[2]
    const retention = reached.map(count => n ? count / n : 0)
    const mean = n ? total / n : 0
    return scoreResult({id,n,manual,auto,done,fast,replay,mean,half,retention})
  })
  return orderScores(scores)
}

function scoreResult({id,n,manual,auto,done,fast,replay,mean,half,retention}){
    const tenth = x => Math.round(x * 10) / 10
    const points = n ? Math.max(0, Math.min(100,
      55 * mean + (35 * done - 15 * fast + 10 * replay) / n)) : null
    const raw = n ? tenth(points) : null
    const score = n ? tenth((n * points + 5 * 50) / (n + 5)) : null
    const confidence = n < 5 ? '樣本不足' : n < 15 ? '初步' : '較穩定'
    let hint = '尚無可計分的播放紀錄'
    if (n && n < 5) hint = `目前僅 ${n} 次播放，完播 ${done} 次`
    else if (fast * 4 >= n && n) hint = `${n} 次播放中有 ${fast} 次很快就切歌`
    else if (replay) hint = `主動重播 ${replay} 次，完播 ${done} 次`
    else if (n && auto === n) hint = `全部為自動接播，完播 ${done} 次`
    else if (n) hint = `${half} 次聽了至少一半，${done} 次完播`
    return {id, n, manual, auto, done, fast, replay, mean, half, score, raw,
            confidence, hint, retention}
}
function orderScores(scores){
  return scores.sort((a, b) => (b.n >= 5) - (a.n >= 5) ||
    (b.score ?? -1) - (a.score ?? -1) || b.n - a.n)
}

window.soundroomTotals = function(songs,rows,scope='all'){
 const grouped=new Map(songs.map(s=>[s.id,{id:s.id,n:0,auto:0,manual:0,done:0,fast:0,replay:0,amount:0,half:0,ten:0,quarter:0,threeq:0,almost:0}]))
 for(const row of rows){
  const dest=grouped.get(row.song),source=row.origin===1?'manual':'auto'
  if(!dest||scope!=='all'&&source!==scope)continue
  dest[source]+=row.n
  for(const key of ['n','done','fast','replay','amount','half','ten','quarter','threeq','almost'])dest[key]+=row[key]
 }
 return orderScores([...grouped.values()].map(row=>scoreResult({...row,
  mean:row.n?row.amount/10000/row.n:0,
  retention:['ten','quarter','half','threeq','almost'].map(key=>row.n?row[key]/row.n:0)
 })))
}
