import fs from 'node:fs'
import vm from 'node:vm'
const sandbox = vm.createContext({})
sandbox.window=sandbox
for(const file of ['music','dance','ring','night','party','street','tape','snow','star']) vm.runInContext(fs.readFileSync('./docs/'+file+'.js','utf8'),sandbox)
const versions=Object.fromEntries([...sandbox.SONGS,...sandbox.PARTY_SONGS,...sandbox.STREET_SONGS,...sandbox.TAPE_SONGS,...sandbox.SNOW_SONGS,...sandbox.STAR_SONGS].flatMap(s=>s.versions.filter(v=>!/試聽|對照/.test(v.label)).map(v=>[v.url,[s.id,Math.round(v.len*1000)]])))
fs.writeFileSync('backend/countable.json',JSON.stringify(versions,null,1)+'\n')
console.log(Object.keys(versions).length+' eligible versions')
