'use strict';

// Remux the library's AAC-LC files into one fast-start M4A. Only MP4 indexes
// are rebuilt. The encoded packets go straight into the Blob, never via PCM.
window.joinSoundroom = (() => {
  const rate = 32000, frame = 1024
  const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const read = (bytes, offset) => view(bytes).getUint32(offset)
  function check(ok) {
    if (!ok) throw new Error('Incompatible Soundroom audio')
  }
  function words(...values) {
    const out = new Uint8Array(4 * values.length), data = view(out)
    values.forEach((n,i) => data.setUint32(i*4,n))
    return out
  }
  function header(name, size) {
    const out = words(size, 0)
    for (let i=0; i<4; i++) out[4+i] = name.charCodeAt(i)
    return out
  }
  function box(name, ...parts) {
    const bytes = new Uint8Array(parts.reduce((sum,b) => sum+b.length,8))
    bytes.set(header(name,bytes.length))
    let pos = 8
    for (const part of parts) {
      bytes.set(part,pos)
      pos += part.length
    }
    return bytes
  }
  function field(bytes, offset, ...values) {
    const copy = new Uint8Array(bytes)
    copy.set(words(...values),offset)
    return copy
  }
  function child(bytes, name, start=8) {
    for (let i=start; i+8<=bytes.length;) {
      const size = read(bytes,i)
      check(size>=8 && i+size<=bytes.length)
      if (String.fromCharCode(...bytes.subarray(i+4,i+8))===name)
        return bytes.subarray(i,i+size)
      i += size
    }
    throw new Error('Missing M4A box ' + name)
  }
  function parse(file) {
    check(file instanceof Uint8Array)
    const moov=child(file,'moov',0), trak=child(moov,'trak'), mdia=child(trak,'mdia')
    const minf=child(mdia,'minf'), stbl=child(minf,'stbl')
    const stsd=child(stbl,'stsd'), stsz=child(stbl,'stsz'), stts=child(stbl,'stts')
    const mdhd=child(mdia,'mdhd'), elst=child(child(trak,'edts'),'elst')
    // These exports use one interleave-free mdat, variable packet sizes,
    // a single audio description, and a version 0 edit skipping AAC priming.
    const data=child(file,'mdat',0).subarray(8)
    check(read(mdhd,20)===rate && read(elst,12)===1 && read(elst,20)===frame)
    check(stsd.length===106 && read(stsd,20)===0x6d703461 && read(stsd,48)===rate*65536)
    check(read(child(stbl,'stco'),16)===data.byteOffset-file.byteOffset)
    const count=read(stsz,16), sizes=stsz.subarray(20), table=view(sizes)
    check(count>=2 && sizes.length===4*count && read(stsz,12)===0)
    let total=0
    for(let i=0;i<sizes.length;i+=4) total+=table.getUint32(i)
    check(total===data.length)
    const last=read(mdhd,24)-(count-1)*frame
    check(read(stts,20)===frame && read(stts,16)>=count-1 && last>0 && last<=frame)
    return {file,moov,trak,mdia,minf,stbl,stsd,mdhd,data,count,sizes,last}
  }
  return function joinSoundroom(files) {
    check(Array.isArray(files) && files.length>0 && files.length<=1024)
    const parts=files.map(parse), first=parts[0]
    const {file,moov,trak,mdia,minf,stbl,stsd,mdhd}=first
    const starts=[], offsets=[], chunks=[]
    let packets=0, bytes=0, maxRate=0
    parts.forEach((part,i)=>{
      // esds bitrate fields vary. The decoder configuration must be identical.
      check(stsd.every((b,j)=>(j>=82 && j<90) || b===part.stsd[j]))
      maxRate=Math.max(maxRate,read(part.stsd,82))
      starts.push(packets*frame/rate)
      offsets.push(bytes)
      chunks.push(words(i+1,part.count,1))
      packets+=part.count
      bytes+=part.data.length
    })
    // Do not trim intermediate packets or use a multi-edit timeline. Their
    // overlap and padding preserve the original first frame of each song.
    // Each song has the same priming delay, cancelled by the first edit.
    const last=parts[parts.length-1].last
    const ticks=(packets-1)*frame+last, audible=ticks-frame
    check(ticks<=0xffffffff && bytes<0xffffffff-8)
    const ftyp=child(file,'ftyp',0)
    const mvhd=field(child(moov,'mvhd'),20,rate,audible)
    const tkhd=field(child(trak,'tkhd'),28,audible)
    const edts=box('edts',box('elst',words(0,1,audible,frame,0x10000)))
    const stco=box('stco',words(0,parts.length),new Uint8Array(parts.length*4))
    const tables=box('stbl',
      field(stsd,82,maxRate,Math.round(bytes*8*rate/ticks)),
      box('stts',words(0,2,packets-1,frame,1,last)),
      box('stsc',words(0,parts.length),...chunks),
      box('stsz',words(0,0,packets),...parts.map(p=>p.sizes)),
      stco,child(stbl,'sgpd'),field(child(stbl,'sbgp'),20,packets))
    const media=box('mdia',field(mdhd,24,ticks),child(mdia,'hdlr'),
      box('minf',child(minf,'smhd'),child(minf,'dinf'),tables))
    const index=box('moov',mvhd,box('trak',tkhd,edts,media))
    const start=ftyp.length+index.length+8
    check(start+bytes<=0xffffffff)
    let chunkOffsets=index
    for (const key of ['trak','mdia','minf','stbl','stco']) chunkOffsets=child(chunkOffsets,key)
    const positions=view(chunkOffsets)
    offsets.forEach((offset,i)=>positions.setUint32(16+i*4,start+offset))
    const blob=new Blob([ftyp,index,header('mdat',bytes+8),...parts.map(p=>p.data)],{type:'audio/mp4'})
    return {blob,starts,duration:audible/rate}
  }
})()
