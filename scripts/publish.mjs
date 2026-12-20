// Prepare a new public repository from the checked files only. Never use a
// saved remote, rewrite any Git history, or retrieve a GitHub access token.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createHash} from 'node:crypto'

const root = fileURLToPath(new URL('..',import.meta.url))
const args = process.argv.slice(2)
const plan = args.length===0
if(!plan && !(args[0]==='--public' && /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(args[1]) && args.length===2)){
  throw Error('Expected --public GITHUB_LOGIN or no arguments for a local check')
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'soundroom-release-'))
function command(name,params,options={}){
  return execFileSync(name,params,{cwd:dir,encoding:'utf8',env:{...process.env,GH_HOST:'github.com',GH_PROMPT_DISABLED:'1',GIT_TERMINAL_PROMPT:'0'},...options})?.trim()
}
const git=(...params)=>command('git',params)
const api=(suffix,body)=>JSON.parse(command('gh',['api','--hostname','github.com',suffix,...(body?['--method','POST','--input','-']:[])],body?{input:JSON.stringify(body)}:{}))
try {
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8'))
 let bytes=0
 for(const [file,hash] of Object.entries(manifest)){
  if(path.isAbsolute(file)||file.includes('..')||file.includes('\\')||file.startsWith('.git/')||file.startsWith('.github/'))throw Error('Invalid path')
  const source=path.join(root,file)
  if(fs.lstatSync(source).isSymbolicLink()||!fs.statSync(source).isFile())throw Error(file)
  const data=fs.readFileSync(source)
  if(createHash('sha256').update(data).digest('hex')!==hash)throw Error('File changed: '+file)
  bytes+=data.length
  const target=path.join(dir,file)
  fs.mkdirSync(path.dirname(target),{recursive:true})
  fs.copyFileSync(source,target)
 }
 fs.copyFileSync(path.join(root,'release.json'),path.join(dir,'release.json'))
 command(process.execPath,['--test','tests/player.test.cjs','backend/worker.test.mjs'],{stdio:'inherit'})
 git('init','--quiet','-b','main')
 git('add','-f','--','.')
 if(git('ls-files').split('\n').length!==Object.keys(manifest).length+1)throw Error('File count mismatch')
 git('-c','user.name=Soundroom','-c','user.email=soundroom@users.noreply.github.com','commit','-q','-m','Publish the Soundroom player, tracks, lyrics and optional analytics service')
 console.log('Soundroom',Object.keys(manifest).length,'verified files,',bytes,'bytes')
 if(plan){
  console.log('Local check complete. No remote changes.')
 }else{
  const login=api('user').login
  if(login.toLowerCase()!==args[1].toLowerCase())throw Error('Signed-in GitHub account differs from the requested account')
  const name='soundroom'
  const created=api('user/repos',{name,private:false,auto_init:false,description:'Soundroom · 原創音樂庫'})
  if(created.full_name!==login+'/'+name||created.private)throw Error('Unexpected repository')
  const repo='repos/'+created.full_name
  console.log(created.html_url)
  git('-c','credential.helper=','-c','credential.https://github.com.helper=!gh auth git-credential','push',
    'https://github.com/'+created.full_name+'.git','HEAD:refs/heads/main')
  if(api(repo+'/commits/main').sha!==git('rev-parse','HEAD'))throw Error('Commit mismatch')
  const pages=api(repo+'/pages',{source:{branch:'main',path:'/docs'}})
  console.log('GitHub accepted the Pages configuration.',pages.html_url)
 }
}finally{
 fs.rmSync(dir,{recursive:true,force:true})
}
