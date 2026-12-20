'use strict';

// Treat a listen as a union of media intervals. Seeking and replaying the same
// passage must not inflate the percentage heard.
function mergeListened(ranges, length) {
  const result = []
  for (let [from, to] of ranges.slice().sort((a,b) => a[0]-b[0])) {
    from = Math.max(0,from)
    to = Math.min(length,to)
    if (!(to > from)) continue
    const prev = result[result.length-1]
    if (prev && from <= prev[1]) prev[1] = Math.max(prev[1],to)
    else result.push([from,to])
  }
  return result
}

function createJournal(audio, initial, store, audience) {
  let entries = initial.slice(0,1000)
  let live = null, prepared = null, anchor = null, savedAt = 0
  function prepare(id, version, excerpt, resume, origin='manual') {
    live = null
    anchor = null
    prepared = {id, version, excerpt, resume, origin}
  }
  function playing(crossed=false,age=audio.currentTime||0) {
    if (!prepared || live || (!crossed && (audio.ended || audio.paused))) return false
    const {id,version,excerpt,resume,origin} = prepared
    live = resume && !resume.done && resume.url === version.url ? resume : {
      id, url:version.url, len:version.len, at:Date.now()-Math.round(crossed?age*1000:0), pos:0, origin,
      replay:origin==='manual' && entries.some(r=>r.id===id&&!r.clip&&r.origin!=='hook'&&r.ratio>=0.25),
      ranges:[], ratio:0, done:false, clip:excerpt || /試聽|對照/.test(version.label)
    }
    if(live!==resume)audience?.begin(live,entries)
    live.skipped=false;live.interrupted=false;live.ended=false
    entries = [live, ...entries.filter(row => row !== live)].slice(0,1000)
    sample(true)
    return true
  }
  function sample(force=false, ended=false, final=false) {
    if (!live) return false
    const now = Date.now()
    const pos = audio.currentTime
    if (Number.isFinite(audio.duration) && audio.duration>0) live.len = audio.duration
    if (Number.isFinite(pos) && !audio.error) live.pos = Math.max(0,Math.min(pos,live.len))
    const next = []
    // HTMLMediaElement.played excludes seeks and includes intervals accumulated
    // while background tabs have their timeupdate events throttled.
    try {
      const played = audio.played
      for (let i=0; i<played.length; i++) next.push([played.start(i),played.end(i)])
    } catch {}
    if (!next.length && !audio.seeking && anchor && pos>anchor.pos &&
        pos-anchor.pos <= (now-anchor.time)/1000*(audio.playbackRate || 1)+0.25)
      next.push([anchor.pos,pos])
    anchor = audio.paused || audio.seeking ? null : {pos,time:now}
    live.ranges = mergeListened(live.ranges.concat(next),live.len)
    live.ratio = live.ranges.reduce((sum,[a,b]) => sum+b-a,0)/live.len
    if (ended && !live.clip && live.ratio>=0.9) live.done = true
    if (!force && now-savedAt<4000) return false
    savedAt = now
    audience?.sample(live,live.interrupted||audio.error?'error':ended?'end':live.skipped?'skip':
        final||audio.paused?'pause':'open')
    store(entries)
    return true
  }
  function finish(ended=false, reason='') {
    if(live){
      live.ended=ended
      live.skipped=!ended&&reason==='skip'
      live.interrupted=!ended&&reason==='error'
    }
    sample(true,ended,true)
    live = prepared = anchor = null
  }
  return {
    prepare, playing, sample, finish,
    seek:() => {anchor=null},
    clear() {live=prepared=anchor=null; entries=[]; store(entries)},
    get live(){return live},
    get rows(){return entries}
  }
}

function lastCue(times, time) {
  let i = times.length-1
  while (i >= 0 && times[i] > time) i--
  return i
}
