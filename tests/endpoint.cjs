'use strict'
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')

// No network. Load the checked-in migrations and SQL handler into RAM.
module.exports=async ()=>{
  const {submit,totals}=await import('../backend/audience.mjs')
  const sql=new DatabaseSync(':memory:')
  sql.exec(fs.readFileSync(path.join(__dirname,'../backend/schema.sql'),'utf8'))
  const d1={
    prepare(query){
      const statement=sql.prepare(query)
      return {bind(...a){return {run:()=>statement.run(...a),all:()=>({results:statement.all(...a)})}}}
    },
    async batch(stmts){
      sql.exec('BEGIN')
      try {const result=stmts.map(s=>s.run());sql.exec('COMMIT');return result}
      catch(e){sql.exec('ROLLBACK');throw e}
    }
  }
  let now=1750000000000
  const rows=days=>totals(d1,days,now)
  const posts=[],errors=[]
  async function endpoint({path,method,body,beacon,opts,now:t}){
    try{
      now=t
      const url=new URL(path,'https://localhost.invalid')
      assert.equal(url.pathname,'/api/listens')
      if(method==='POST'){
        const type=beacon?body.type:new Headers(opts.headers).get('content-type')||body.type
        assert.equal(type?.split(';')[0],'application/json')
        const text=typeof body==='string'?body:await body.text()
        assert.ok(Buffer.byteLength(text)<8192)
        const items=JSON.parse(text)
        assert.ok(await submit(d1,items,now),text)
        posts.push(...items)
        return new Response(null,{status:204})
      }
      assert.equal(method,'GET')
      const days=Number(url.searchParams.get('days')||0)
      assert.ok([0,7,30].includes(days))
      return Response.json({days,rows:await rows(days)})
    }catch(e){
      errors.push(e)
      return new Response(null,{status:400})
    }
  }
  return {endpoint,rows,posts,errors,sql}
}
