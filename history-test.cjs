// node history-test.cjs (Node 24+). Every phase runs in a fresh process.
// The only storage files used are in a private temporary directory.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {spawnSync} = require('node:child_process')
const phase = process.argv[2]
const key='wordwell.progress'

if(!phase){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wordwell-history-'))
 try{
  for(const zone of ['Asia/Singapore','America/New_York']){
   let failed=false
   for(const step of ['time-write','time-read','answers','answer-read','games','game-read','restore','restored','late','boundary','hidden','timeout','paused','recover','minute-write','minute-read','game-background']){
    const file=step.startsWith('minute-')?'minute':step==='game-background'?'game-background':step.startsWith('time-')?'time':step.startsWith('restore')?'copy':['late','boundary','hidden','timeout','paused','recover'].includes(step)?step:'activity'
    const result=spawnSync(process.execPath,['--no-warnings','--experimental-webstorage',
      '--localstorage-file='+path.join(dir,zone.split('/')[1]+file),__filename,step,dir],{
       encoding:'utf8',env:{...process.env,TZ:zone}
    })
    if(result.status!==0){failed=true;console.error(zone,step,result.stderr.slice(0,400))}
    else console.log('PASS',zone,step,result.stdout.trim())
   }
   if(failed)process.exitCode=1
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}else run().catch(e=>{console.error(e);process.exitCode=1})

async function run(){
 const src=fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
 const nodes={'#words':{textContent:src.split('text/plain">')[1].split('</script>')[0]}}
 const handlers={}
 const on=(type,f)=>(handlers[type]??=[]).push(f)
 const fire=type=>(handlers[type]??[]).forEach(f=>f({type,target:{tagName:'BUTTON',closest(){return null}}}))
 const document={querySelector(s){return nodes[s]??={value:'',style:{setProperty(){}},focus(){}}},
  addEventListener:on,hasFocus:()=>true,createElement:()=>({click(){}})}
 let ticker,advance
 const window={addEventListener:on,setTimeout(fn,ms){advance={fn,ms}},clearTimeout(){advance=null},setInterval(f,ms){if(ms===250)ticker=f;return ms},clearInterval(ms){if(ms===250)ticker=null}}
 let time=new Date(2027,2,13,23,59,50).getTime()
 const day1='2027-03-13',day2='2027-03-14'
 if(['answer-read','games'].includes(phase))time=new Date(2027,2,14,10).getTime()
 if(['game-read','restore','restored'].includes(phase))time=new Date(2027,2,15,10).getTime()
 const plus=ms=>{time+=ms}
 Date.now=()=>time
 const raw=()=>JSON.parse(localStorage.getItem(key))
 const disk=()=>raw().days??{}
 const backupFile=path.join(process.argv[3],process.env.TZ.split('/')[1]+'-export.json')
 let downloaded
 const url={createObjectURL(blob){downloaded=blob;return 'dummy'},revokeObjectURL(){}}
 const entry=new Function('window','document','URL','confirm','setTimeout',src.split('<script>')[1].split('</script>')[0]+
  `return {go,other,check,next,current,grade,levelAnswer,beginCheck,levelWord,grammarNext,grammarQuestion,
    changeSpeed,gameStep,hitLetter,toggleGame,wordGame,backup,restore,dailyReport,changeHistory,
    answer(text){$('.answer').value=text;check()},type(text){$('.answer').value=text;$('.answer').oninput()},
    board(){return state.dropGame},history(){return state.days},state}`)
 const app=entry(window,document,url,()=>true,()=>{})
 app.go('Practice')
 if(phase==='minute-write'){
  app.other();app.check(true)
  assert.equal(advance.ms,60000)
  plus(11000);document.hidden=true;fire('visibilitychange');fire('pagehide')
  assert.equal(raw().studyLeft,49000)
 }
 if(phase==='minute-read'){
  assert.equal(advance.ms,49000)
  plus(49000);advance.fn()
  assert.equal(raw().retry,1)
  assert.equal(raw().deadline,time+180000)
  assert.equal(disk()[day1].answers,1)
  assert.equal(raw().records.why.miss,1)
 }
 if(phase==='game-background'){
  app.other();app.answer(app.current());app.next();app.go('Word Game')
  const before=JSON.stringify(app.board().blocks)
  document.hidden=true;fire('visibilitychange');plus(60000)
  document.hidden=false;fire('visibilitychange')
  for(let i=0;i<240;i++){plus(50);app.gameStep()}
  assert.equal(JSON.stringify(app.board().blocks),before)
  assert.equal(nodes['#pauseGame'].textContent,'Resume')
  app.toggleGame();plus(200);app.gameStep()
  assert.notEqual(JSON.stringify(app.board().blocks),before)
 }
 if(phase==='time-write'){
  fire('pointerdown');plus(6500);fire('pointerdown');app.go('Progress')
  assert.equal(app.history()[day1].active,6500)
  assert(nodes.main.innerHTML.includes('0m 6s'))
  fire('pagehide')
 }
 if(phase==='time-read'){
  assert.equal(disk()[day1]?.studyMs,6500,'time shown in Progress must survive process exit')
 }
 if(phase==='answers'){
  fire('pointerdown');app.other();plus(4000);app.answer(app.current());app.next()
  plus(3000);app.answer('zzz');app.next()
  plus(5000);app.answer(app.current());app.next()
  plus(4000);app.answer(app.current());app.next()
  app.go('Grammar');plus(1000);app.type(app.grammarQuestion()[2]);app.grammarNext()
  app.go('Level Check');app.beginCheck();plus(2000);app.type(app.levelWord());app.levelAnswer()
  app.go('Progress')
  assert.equal(disk()[day1].studyMs,10000)
  assert.equal(disk()[day2].studyMs,9000)
 }
 if(phase==='answer-read'){
  const a=disk()[day1],b=disk()[day2]
  assert.deepEqual([a.answers,a.learning.newWords,a.learning.correct,a.responseMs],[2,2,1,7000])
  assert.deepEqual([b.answers,b.learning.newWords,b.learning.correct,b.learning.grammarCorrect,b.learning.checkCorrect,b.responseMs],[3,1,1,1,1,7000])
  app.go('Progress')
  const report=nodes.main.innerHTML
  assert(report.includes('<th scope="row">'+day1+'</th><td>0m 10s</td><td>2</td><td>0</td><td>0</td><td>50%</td>'))
  assert(report.includes('<th scope="row">'+day2+'</th><td>0m 9s</td><td>1</td><td>0</td><td>0</td><td>100%</td><td>1/1</td><td>1/1</td>'))
 }
 function play(ms){for(let j=0;j<ms;j+=50){plus(50);app.gameStep()}}
 if(phase==='games'){
  time=new Date(2027,2,14,23,59,55).getTime()
  app.go('Word Game');app.changeSpeed('Super Easy')
  for(let n=0;n<10;n++){
   play(1000)
   const b=app.board().blocks[0]
   const letter=b.id[b.gap]
   if(n===0)app.hitLetter(letter==='a'?'b':'a')
   app.hitLetter(letter)
  }
  app.changeSpeed('Hard')
  play(1000);app.toggleGame();play(15000);app.toggleGame()
  play(20000)
  assert(nodes.main.innerHTML.includes('Game Over'))
  app.go('Progress')
 }
 if(phase==='game-read'){
  for(let i=0;i<3;i++){app.go('Word Game');app.go('Progress')}
  const first=disk()[day2].games['Super Easy']
  const second=disk()['2027-03-15'].games
  assert.deepEqual([first.time,first.cleared,first.errors,first.won],[5000,4,1,0])
  assert.deepEqual([second['Super Easy'].time,second['Super Easy'].cleared,second['Super Easy'].won],[5000,6,1])
  assert.deepEqual([second.Hard.time,second.Hard.missed,second.Hard.lost],[18000,5,1])
  assert.equal(Object.values(raw().records).reduce((n,r)=>n+(r.letters?.cleared||0),0),10)
  assert.equal(Object.values(raw().records).reduce((n,r)=>n+(r.letters?.missed||0),0),5)
  const table=nodes.main.innerHTML
  assert(table.includes('<th scope="row">2027-03-15</th><td>0m 23s</td><td>2</td><td>1</td><td>1</td><td>6</td><td>5</td><td>0</td><td>55%</td>'))
  assert(table.includes('<th scope="row">Total</th><td>0m 28s</td><td>2</td><td>1</td><td>1</td><td>10</td><td>5</td><td>1</td><td>67%</td>'))
  app.backup()
  fs.writeFileSync(backupFile,await downloaded.text())
 }
 if(phase==='restore'){
  await app.restore({text:()=>fs.readFileSync(backupFile,'utf8')})
  assert(localStorage.getItem(key+'.before-restore'))
 }
 if(phase==='restored'){
  const original=JSON.parse(fs.readFileSync(backupFile,'utf8'))
  for(const part of ['days','records','dropGame','grammar','level'])assert.deepEqual(raw()[part],original[part],part)
 }
 if(phase==='late'){
  time=new Date(2027,2,13,23,55).getTime()
  app.other();app.go('Words')
  time=new Date(2027,2,14,10).getTime()
  app.go('Practice')
  assert.equal(disk()[day1]?.timeouts??0,0,'no timeout while the question is off screen')
  assert.equal(disk()[day1]?.learning?.newWords??0,0)
  assert.equal(disk()[day2]?.answers??0,0)
 }
 if(phase==='hidden'){
  fire('pointerdown');app.other();plus(8000)
  document.hidden=true;fire('visibilitychange');fire('pagehide')
  plus(3600000)
  document.hidden=false;fire('visibilitychange')
  assert.equal(nodes['.countdown'].textContent,'2:52')
  plus(3000);app.answer(app.current())
  assert.equal(disk()[day2].responseMs,11000)
  assert.equal(disk()[day1].active,8000)
  assert.equal(disk()[day2].active,3000)
  assert.equal(disk()[day2].timeouts,0)
 }
 if(phase==='timeout'){
  time=new Date(2027,2,13,23,56,59,900).getTime()
  fire('pointerdown');app.other()
  plus(180200);ticker()
  assert.deepEqual([disk()[day1].answers,disk()[day1].timeouts,disk()[day1].learning.newWords],[1,1,1])
  assert.equal(disk()[day2]?.answers??0,0)
  assert.equal(disk()[day1].active,60000)
  assert.equal(disk()[day1].responseMs,180000)
 }
 if(phase==='paused'){
  app.other();app.answer(app.current());app.next()
  app.go('Word Game');app.toggleGame()
  document.hidden=true;fire('visibilitychange')
  plus(200000);document.hidden=false;fire('visibilitychange')
  play(12000)
  assert.equal(app.board().missed,0,'a paused game must not resume by itself')
 }
 if(phase==='recover'){
  app.other();app.answer(app.current());app.next()
  const previous=localStorage.getItem(key)
  await app.restore({text:()=>'{bad data'})
  assert.equal(localStorage.getItem(key),previous)
  const invalid=JSON.parse(previous)
  invalid.days[day1].learning.correct=999
  await app.restore({text:()=>JSON.stringify(invalid)})
  assert.equal(disk()[day1].learning.correct,1,'import cannot produce more correct answers than attempts')
 }
 if(phase==='boundary'){
  app.other()
  // A person presses Check just before midnight. The clock ticks during grading.
  time=new Date(2027,2,13,23,59,59,998).getTime()
  Date.now=()=>time++
  app.answer(app.current())
  for(const [date,d] of Object.entries(disk())){
   const l=d.learning
   assert.equal(d.answers,(l?.newWords||0)+(l?.reviews||0)+(l?.grammar||0)+(l?.checks||0),date)
  }
 }
}
