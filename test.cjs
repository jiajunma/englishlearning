// Run with node test.cjs. Isolated state and markup checks, no browser or user data.
const assert = require('node:assert/strict')
const html = require('node:fs').readFileSync(__dirname+'/index.html','utf8')
const key='wordwell.progress'
const audio=[],utterances=[]
function open(store,src=html,home=false){
 let timer=null,automatic=null,delay=null,narrow=false,cancels=0
 const speech={cancel(){cancels++},speak(u){audio.push(u.text);utterances.push(u)}}
 function Utterance(text){this.text=text}
 const nodes={'#words':{textContent:src.split('text/plain">')[1].split('</script>')[0]}}
 const handlers={}
 const document={querySelector(s){return nodes[s]??={value:"",style:{setProperty(k,v){this[k]=v}},focus(){}}},addEventListener(type,callback){(handlers[type]??=[]).push(callback)}}
 const localStorage={getItem(k){return store[k]??null},setItem(k,v){store[k]=v}}
 const app=Function('document','window','localStorage','speechSynthesis','SpeechSynthesisUtterance',src.split('<script>')[1].split('</script>')[0]+
  `return {getPage:()=>page,kids,setKids,guardClick,protectEnter,startHold,cancelHold,allowPress,gameKey,add,previewWord(w){preview=w;render()},handlers:window.handlers,dayKey,sumGames,dailyReport,changeHistory,cancels(){return window.cancels()},narrow(on){window.narrow(on)},gameBonus,letterBreakdown,recordLetter,eligibleWords,wordGame,letterChoices,gameStep,hitLetter,changeSpeed,toggleGame,dropSpeed,delay(){return window.delay()},advance(){window.advance()},lineEvent,toggleFalling,fallingEnabled,setWho,spokenText,voices,score,grade,displayScore,studyEvent,trackTime,pauseStudy,rollup,list,sortBy(x){wordOrder=x},edits,inlineText,setEncouragement,other,check,tick(){window.tick()},node:$,choose,unitWords,unitName,totals,grammarItems,grammarQuestion,topic,grammarNext,hearGrammar,fill(v){$(".answer").value=v},refs,prompts,db,state,beginCheck,levelAnswer,levelWord,current,rec,status,words,card,encode,decode,save,go,main,
   sentence,speak,checkOnly(){check(true)},resume(){next()},answer(ok=true){
    if(!state.stage)return next()
    for(let i=0;i<(ok?1:3);i++){$('.answer').value=ok?current():'???';next();next()}
   }}`)(document,{handlers,cancels(){return cancels},narrow(on){narrow=on},matchMedia(q){return {matches:narrow&&q.includes("650px")}},speechSynthesis:speech,setTimeout(fn,ms){automatic=fn;delay=ms;return 2},delay(){return delay},clearTimeout(){automatic=null;delay=null},advance(){const fn=automatic;automatic=null;fn?.()},tick(){timer?.()},setInterval(f){timer=f;return 1},clearInterval(){timer=null }},localStorage,speech,Utterance)
 if(!home&&app.getPage()==='Home')app.go('Practice')
 return app
}
const store={}
let app=open(store)
assert.equal(app.state.test,null)
assert.equal(app.words.length,1288)
for(const w of app.words)assert(app.card(w).includes('<mark>'),w)
const read=file=>require('node:fs').readFileSync(__dirname+'/corpus/'+file,'utf8')
const sourceLines=new Set((read('candidates.tsv')+'\n'+read('extension.tsv')+'\n'+read('reading.tsv')).split('\n'))
const inventory=read('vocabulary.tsv').trim().split('\n').slice(1).map(line=>line.split('\t')[0])
for(const w of inventory)assert(app.words.includes(w),w)
assert.equal(new Set(app.words.map(w=>w.toLowerCase())).size,1288)
const sourceBooks=JSON.parse(read('sources.json'))
for(const [id,[book]] of Object.entries(app.refs))assert(sourceBooks[book],id)
for(const {id,line} of Object.values(app.db)){
 assert(sourceLines.has([...app.refs[id],line].join('\t')),id)
}
for(const [id,[line,b,o]] of Object.entries(app.prompts)){
 assert(sourceLines.has([b,o,line].join('\t')),id)
 assert.notEqual(line,app.db[id].line)
}
const initial=JSON.stringify(app.decode(app.encode()).records)
app.go('Level Check')
app.beginCheck()
for(let i=0;i<37;i++){
 if(i===6){app=open(store);app.go('Level Check')}
 const w=app.levelWord()
 assert(app.main.innerHTML.includes('inlineWord'))
 assert(!app.main.innerHTML.includes('class="sketch"'))
 const fail=i<3||i===20
 for(let j=0;j<(fail?3:1);j++){app.fill(fail?'???':w);app.levelAnswer();app.levelAnswer()}
}
assert.equal(app.state.level.phase,3)
assert.equal(app.state.level.right.length,17)
assert.equal(app.state.level.confirmed,16)
assert.equal(JSON.stringify(app.state.records),initial)
app.go('Practice')
assert.equal(app.current(),'why')

assert.deepEqual([...app.unitWords.values()].map(a=>a.length),[220,200,210,210,208,240])
for(const unit of [...app.unitWords.keys()]){
 app.choose(unit)
 for(let i=0;app.current()&&app.unitName()===unit;i++){
  assert(i<3000)
  assert(app.state.reviewTail||app.unitWords.get(unit).includes(app.current())||app.rec(app.current()).attempted)
  if(app.state.stage===2)assert(app.main.innerHTML.includes('inlineWord'),app.current())
  app.answer()
 }
 assert(app.unitWords.get(unit).every(w=>app.rec(w).done||app.rec(w).attempted))
}
assert(app.words.every(w=>app.rec(w).done))
const migrated={'wordwell-dolch-1':JSON.stringify({records:{I:{done:true},little:{miss:2,due:3,streak:1}},queue:['little'],pos:0,stage:1,round:2})}
app=open(migrated)
assert.equal(app.state.stage,2)
assert.equal(app.status('I'),'Mastered')
assert.equal(app.rec('I').mastery,1)
assert.equal(app.rec('little').mastery,.6)
assert.equal(app.rec('little').streak,1)
assert.deepEqual(app.decode(app.encode()).records,app.state.records)
const updated=html.replace(/\nlittle\|.*\n/,'\n').replace('I|aɪ|the person speaking|What would I do?', 'MeNew|aɪ|speaker|MeNew sees.|i\nextra|e|more|An extra day.')
app=open(migrated,updated)
assert.equal(app.status('MeNew'),'Mastered')
assert(!app.rec('extra').done)
assert.equal(open(migrated).rec('little').miss,2)
for(const raw of ['{', '{"version":99}']){
 const broken={[key]:raw}
 open(broken).save()
 assert.equal(broken[key],raw)
}
const paused={}
app=open(paused);for(let i=0;i<5;i++)app.answer();app.checkOnly()
app=open(paused);app.advance();app.answer()
assert.equal(app.state.pos,1)
assert.equal(app.rec('why').miss,1)
assert.equal(app.rec('why').mastery,0)
app.answer()
assert.equal(app.rec('what').mastery,.33)
assert.equal(open(paused).rec('what').mastery,.33)
assert.equal(app.state.pending,undefined)
const first=open(store),later=open(store)
later.state.round++;later.save()
assert.equal(first.save(),false)
const retired=open({[key]:JSON.stringify({...JSON.parse(store[key]),test:'welcome'})})
assert.equal(retired.state.test,null)
console.log('PASS: optional level check, practice, migration and stale tabs')
const practice={}
let gram=open(practice)
gram.go('Grammar')
for(const [k,v,a,t,b,o] of gram.grammarItems)assert(sourceLines.has([b,o,t].join('\t')),v)
gram.grammarNext(true)
gram=open(practice);gram.go('Grammar')
assert.equal(gram.state.grammar.pending,false)
gram.advance();gram.grammarNext(true);gram.advance();gram.grammarNext(true);gram.advance()
for(let i=0;i<3;i++){
 gram.topic(i)
 let steps=0
 while(gram.grammarQuestion()){
  assert(++steps<50)
  const q=gram.grammarQuestion()
  assert(gram.main.innerHTML.includes('inlineWord'))
  gram.hearGrammar()
  assert(audio.at(-1).includes('blank'))
  gram.fill(q[2]);gram.grammarNext()
  assert.equal(audio.at(-1),q[3])
  gram.grammarNext()
 }
}
assert.equal(Object.keys(gram.state.grammar.scores).length,46)
assert.equal(gram.state.test,null)
console.log('PASS: 46 original grammar lines, answer masking, audio prompts and resume')
const learner=open({})
assert(learner.state.queue.includes('that'))
assert(learner.state.queue.filter(w=>['who','when','why','what','which','how','where'].includes(w)).length<=2)
for(const w of ['I','a','the'])assert.equal(learner.status(w),'Mastered')
const encountered=new Set()
for(let i=0;i<75;i++){encountered.add(learner.current());learner.answer()}
assert(['why','which','what','that','laugh'].every(w=>encountered.has(w)))
console.log('PASS: personalised entry, balanced rolling review')
const illustrated=app.words.filter(w=>app.card(w).includes('class="sketch"'))
assert.deepEqual(illustrated.sort(),['bell','boat','jump','laugh','nest','sing'])
for(const w of illustrated)assert.match(app.card(w),/data-pos="(noun|verb)"/)
console.log('PASS: selected nouns and verbs only, no picture cues in assessment')
const unitStore={}
let u=open(unitStore)
const [one,two]=u.unitWords.keys()
assert.deepEqual([...u.unitWords.values()].flat().sort(),[...u.words].sort())
assert.equal(u.unitName(),one)
assert.deepEqual(u.totals(one),[3,220])

u.answer()
const at=u.current()
u.choose(two)
assert(u.state.queue.every(w=>u.unitWords.get(two).includes(w)))
for(let i=0;i<6;i++)u.answer()
const word=u.current()
u.choose(one)
u=open(unitStore)
assert.equal(u.unitName(),one)
assert.equal(u.current(),at)
u.choose(two)
assert.equal(u.state.stage,2)
assert.equal(u.current(),word)
for(let i=0;i<4;i++)u.answer()
assert.deepEqual(u.totals(two),[0,200])
assert.deepEqual(u.totals(one),[3,220])
u.go('Progress')
assert(u.main.innerHTML.includes('Unit progress'))
const legacyUnit=open({[key]:JSON.stringify({app:'wordwell',version:3,unit:'All words',queue:['why','bird','what','apple'],pos:1,stage:1,round:5,records:{why:{done:true,mastery:1,spelling:1,context:1}}})})
assert.equal(legacyUnit.unitName(),two)
assert.deepEqual(legacyUnit.state.queue,['bird','apple'])
assert.equal(legacyUnit.current(),'bird')
assert.equal(legacyUnit.status('why'),'Mastered')
console.log('PASS: 1288 words in six units, unit switching, progress and legacy queue migration')

const reading=open({})
reading.choose('Unit 6 · Reading I & J')
assert.equal(reading.unitWords.get(reading.unitName()).length,240)
for(const word of ['author','opinion','upset','migrate','hummingbird','bilingual','sundial','creature','maze','glucose']){
 assert(reading.unitWords.get(reading.unitName()).includes(word),word)
}
assert(reading.state.queue.includes('question'))
assert(reading.state.queue.includes('upset'))
assert(reading.state.queue.includes('mystery'))
console.log('PASS: Unit 6 reading vocabulary and first rotation')
reading.go('Words')
assert(reading.main.innerHTML.includes('overpass'))
assert(reading.main.innerHTML.includes('stomp'))
assert(reading.main.innerHTML.includes('Reading questions'))
reading.choose('Unit 1 · Sight words')
reading.go('Words')
assert(!reading.main.innerHTML.includes('Extra meanings'))

const mockStore={}
let timed=open(mockStore)
assert(!timed.main.innerHTML.includes('Spell'))
assert(!timed.main.innerHTML.includes('countdown'))
const realNow=Date.now
let now=realNow()
Date.now=()=>now
try{
 timed.other()
 assert.equal(timed.state.stage,2)
 assert(timed.main.innerHTML.includes('Meaning'))
 assert.match(timed.main.innerHTML,/<blockquote [^>]*class="readLine fill"><input [^>]+> did you put it there/)
 assert.equal(timed.node('.countdown').textContent,'3:00')
 timed.fill('wy')
 timed.node('.answer').oninput()
 now+=179000
 timed=open(mockStore)
 assert.equal(timed.node('.countdown').textContent,'0:01')
 assert.equal(timed.node('.answer').value,'wy')
 now+=1000;timed.tick()
 assert.equal(timed.state.pending,false)
 assert(timed.main.innerHTML.includes('Time’s up'))
 assert(timed.main.innerHTML.includes('W<ins>h</ins>y'))
 assert(!timed.main.innerHTML.includes('class="feedback"'))
 assert.equal(timed.rec('why').miss,1)
 timed.tick()
 assert.equal(timed.rec('why').miss,1)
 timed.resume()
 assert.equal(timed.node('.countdown').textContent,'3:00')
 timed.fill(timed.current());timed.check()
 assert(timed.main.innerHTML.includes('✿'))
 timed.go('Progress')
 timed.setEncouragement(false)
 timed=open(mockStore)
 assert(!timed.main.innerHTML.includes('✿'))
 timed.resume()
 timed.fill(timed.current()[0]+'<'+timed.current().slice(2));timed.check()
 assert(!timed.main.innerHTML.includes('Good try'))
 assert(timed.main.innerHTML.includes('<ins>h</ins>'))
 assert.equal(timed.edits('bokk','book'),'bo<ins>o</ins>k')
 assert.equal(timed.edits('booook','book'),'book')
 timed.resume()
 timed.go('Words')
 now+=181000;timed.tick()
 assert.equal(timed.state.pending,undefined)
 timed.go('Practice')
 assert.equal(timed.state.pending,undefined)
 assert.equal(timed.node('.countdown').textContent,'3:00')
}finally{Date.now=realNow}
const savedV3={app:'wordwell',version:3,round:7,unit:one,stage:1,queue:['why'],pos:0,pending:false,records:{why:{miss:1,spelling:0}},sessions:{[two]:{ids:['apple'],pos:0,stage:1,spelled:[],failed:[],pending:true}}}
const oldStore={[key]:JSON.stringify(savedV3)}
const upgraded=open(oldStore)
assert.equal(oldStore[key+'.before-v5'],JSON.stringify(savedV3))
assert.equal(upgraded.state.stage,2)
assert.equal(upgraded.state.pending,undefined)
assert.equal(upgraded.rec('why').miss,1)
upgraded.choose(two)
assert.equal(upgraded.state.stage,2)
assert.equal(upgraded.state.pending,undefined)
const roll=open({})
for(const w of roll.unitWords.get(one))if(!roll.state.queue.includes(w))roll.state.records[roll.db[w].id]={done:true}
roll.other()
roll.answer(false)
for(let i=0;i<4;i++)roll.answer()
assert.equal(roll.unitName(),two)
assert(roll.state.queue.includes('why'))
assert.equal(new Set(roll.state.queue).size,5)
assert.equal(roll.totals(one)[0],215)
assert(roll.state.queue.filter(w=>roll.unitWords.get(two).includes(w)).length===4)
console.log('PASS: countdown, inline corrections, encouragement, migration and cross-unit review')

const encouragementStore={}
let praise=open(encouragementStore)
praise.other()
praise.fill(praise.current());praise.check()
assert.equal(audio.at(-1),'Well done!')
assert(utterances.at(-1).pitch>1)
assert(praise.main.innerHTML.includes(audio.at(-1)))
praise.resume()
praise.fill('???');praise.check()
assert.match(audio.at(-1),/Good try!/)
praise.resume()
praise.setEncouragement(false)
const before=audio.length
praise.fill(praise.current());praise.check()
assert.equal(audio.length,before)

const twenty={}
let round=open(twenty)
const target=[]
for(let block=0;block<4;block++){
 round.other()
 for(let n=0;n<5;n++){
   target.push(round.current())
   round.fill(round.current());round.check()
   if(block===3&&n===4){
     assert.equal(audio.at(-1),'Congratulations!')
     round=open(twenty)
   }
   round.resume()
 }
}
assert.equal(round.state.stage,2)
assert(round.main.innerHTML.includes('20-word review'))
assert.deepEqual([...round.state.queue].sort(),target.sort())
const missed=round.current()
round.answer(false)
assert.equal(round.rec(missed).done,false)
for(let n=1;n<20;n++){
 if(n===7){
   const at=round.current()
   round.choose(two);round=open(twenty);round.choose(one)
   assert.equal(round.current(),at)
   assert.equal(round.state.pos,7)
 }
 round.answer()
}
assert.equal(round.state.reviewTail,undefined)
assert.equal(round.state.recent.length,0)
assert(round.state.queue.includes(missed))
assert.equal(round.state.stage,0)
const partial=open({})
partial.state.recent=partial.words.slice(50,69).map(w=>partial.db[w].id)
partial.other()
const tail=partial.state.queue.slice(1)
partial.answer()
assert.equal(partial.state.queue.length,20)
for(let n=0;n<20;n++)partial.answer()
assert.deepEqual(partial.state.queue,tail)
assert.equal(partial.state.stage,2)
assert.equal(partial.state.recent.length,0)
console.log('PASS: speech settings, 20-word review, reload, unit switching and mid-round return')

const scores=open({})
assert.equal(scores.displayScore('sundial'),'0.00')
let r={mastery:0,streak:0}
for(const [ok,expected] of [[true,.33],[true,.67],[false,.23],[true,.49],[true,.75],[true,1],[false,.35]]){
 scores.grade(r,ok)
 assert.equal(r.mastery,expected)
 assert.equal(r.done,expected===1)
}
scores.go('Words')
scores.sortBy('high');scores.list('')
assert(scores.node('.list').innerHTML.indexOf('1.00')<scores.node('.list').innerHTML.indexOf('0.00'))
scores.sortBy('low');scores.list('')
assert(scores.node('.list').innerHTML.indexOf('0.00')<scores.node('.list').innerHTML.indexOf('1.00'))
assert.throws(()=>open({},html.replace('a|eɪ|one|','The|eɪ|one|')),/Duplicate spelling/)
const timeData={}
let studying=open(timeData)
now=realNow()
Date.now=()=>now
try{
 studying.studyEvent()
 studying.other()
 for(let i=0;i<5;i++){
  now+=10000;studying.studyEvent();studying.answer()
 }
 studying.go('Progress')
 assert.equal(studying.rollup(1).active,50000)
 assert.equal(studying.rollup(1).answers,5)
 assert.equal(studying.rollup(1).focus,100)
 now+=600000;studying.trackTime()
 assert.equal(studying.rollup(1).active,50000)
 studying.go('Practice');studying.studyEvent()
 now+=240000;studying.pauseStudy()
 assert.equal(studying.rollup(1).active,110000)
 assert.equal(studying.rollup(1).visible,230000)
 assert.equal(studying.rollup(1).focus,63)
 studying=open(timeData)
 assert.equal(studying.rollup(7).active,110000)
 now+=8*86400000
 assert.equal(studying.rollup(7).active,0)
 assert.equal(studying.rollup(0).active,110000)
}finally{Date.now=realNow}
const voicePrefs={}
const pronunciation=open(voicePrefs)
pronunciation.setWho('hoo')
assert.deepEqual(audio.slice(-2),['hoo','Do you know hoo I am?'])
assert.equal(pronunciation.spokenText('Who knows whose whole book this is?'),'hoo knows whose whole book this is?')
assert.equal(open(voicePrefs).spokenText('who'),'hoo')
assert.equal(pronunciation.db.who.line,'Do you know who I am?')
pronunciation.setWho('question')
assert.deepEqual(audio.slice(-2),['Who?','Do you know who I am?'])
console.log('PASS: two-decimal scores, streaks, duplicate guard, time, focus and pronunciation')

const dropStore={}
let drop=open(dropStore)
function tap(mode,tagName='MARK',key=''){
 const line={dataset:{read:mode}}
 let prevented=false
 drop.lineEvent({type:key?'keydown':'click',target:{tagName,closest:()=>line},key,preventDefault(){prevented=true}})
 return prevented
}
assert(!html.includes('class="listen"'))
assert(drop.main.innerHTML.includes('data-read="practice"'))
tap('practice')
assert.equal(audio.at(-1),drop.db.why.line)
assert(tap('practice','BLOCKQUOTE','Enter'))
drop.other()
let pre=audio.length
tap('practice','INPUT')
assert.equal(audio.length,pre)
drop.go('Grammar')
tap('grammar','BLOCKQUOTE')
assert(audio.at(-1).includes('blank'))
drop.go('Level Check')
assert(drop.main.innerHTML.includes('Falling sentences'))
now=realNow()
Date.now=()=>now
try{
 const beforeFirst=audio.length
 drop.beginCheck()
 assert.deepEqual(audio.slice(beforeFirst),[drop.prompts.why[0]])
 assert(drop.main.innerHTML.includes('aria-valuenow="5"'))
 assert(drop.main.innerHTML.includes('class="dropZone"'))
 const deadline=drop.state.level.deadline
 drop.fill('wh')
 drop.node('.answer').oninput()
 now+=9000
 tap('level','BLOCKQUOTE')
 assert.equal(audio.at(-1),drop.prompts.why[0])
 assert.equal(drop.state.level.deadline,deadline)
 drop.toggleFalling(false)
 assert(!drop.main.innerHTML.includes('class="dropZone"'))
 drop=open(dropStore)
 drop.go('Level Check')
 assert.equal(drop.fallingEnabled(),false)
 drop.toggleFalling(true)
 assert(drop.main.innerHTML.includes('--delay:-9000ms'))
 assert.equal(drop.node('.answer').value,'wh')
 assert.equal(drop.state.level.deadline,deadline)
 drop.fill('why');drop.levelAnswer()
 assert(drop.main.innerHTML.includes('fill stopped'))
 const beforeNext=audio.length
 drop.levelAnswer()
 assert.deepEqual(audio.slice(beforeNext),[drop.prompts.which[0]])
 assert(drop.main.innerHTML.includes('--delay:-0ms'))
 now+=180000
 drop.tick()
 assert(drop.state.level.expired)
 assert.equal(drop.state.level.health,4)
 assert(drop.main.innerHTML.includes('fill stopped'))
}finally{Date.now=realNow}
console.log('PASS: sentence replay, input isolation, falling mode, timing and resume')
const healthStore={}
let game=open(healthStore)
game.go('Level Check');game.beginCheck()
for(let i=0;i<6;i++)for(let j=0;j<3;j++){game.levelAnswer(true);game.advance()}
assert.equal(game.state.level.health,0)
assert.equal(game.state.level.index,6)
for(let i=0;i<3;i++){
 game.fill(game.levelWord());game.levelAnswer()
 if(i===1){
  game=open(healthStore);game.go('Level Check')
  assert.equal(game.state.level.combo,2)
 }
 game.levelAnswer()
}
assert.equal(game.state.level.health,1)
assert(game.main.innerHTML.includes('aria-valuenow="1"'))
game.toggleFalling(false)
game.levelAnswer(true)
assert.equal(game.state.level.health,1)
assert(!game.main.innerHTML.includes('aria-label="Health"'))
console.log('PASS: one full-sentence prompt, health loss, zero, recovery, resume and static mode')
const clean=open({})
assert.equal(clean.edits('teh','the'),'t<ins>he</ins>')
assert.equal(clean.edits('','Why'),'<ins>Why</ins>')
assert.equal(clean.edits('wyy','why'),'w<ins>h</ins>y')
assert.equal(clean.edits('whyx','why'),'why')
assert.equal(clean.edits('wh<y','why'),'why')
clean.other()
clean.fill('whhy');clean.check()
assert(clean.main.innerHTML.includes('Leave out the extra “h”.'))
assert(!clean.main.innerHTML.includes('<del>'))
assert(clean.main.innerHTML.includes('>Why</span> did you put it there?'))
assert(!html.includes('background:#fbe0dc')&&!html.includes('background:#c6ebc9'))
console.log('PASS: clean inline spelling corrections and extra-letter hints')

const retryStore={}
let revisit=open(retryStore)
assert.deepEqual(audio.slice(-2),['why',revisit.db.why.line])
revisit.resume()
assert.deepEqual(audio.slice(-2),[revisit.current(),revisit.db[revisit.current()].line])
revisit.other()
const retryWord=revisit.current()
revisit.fill('oops');revisit.check()
assert(revisit.main.innerHTML.includes('Try again'))
revisit.resume()
assert.equal(revisit.state.retry,1)
assert.equal(revisit.current(),retryWord)
assert.equal(revisit.node('.answer').value,'')
revisit.fill('oops');revisit.check()
revisit=open(retryStore)
assert.equal(revisit.state.retry,1)
revisit.resume()
assert.equal(revisit.state.retry,2)
revisit.fill('oops');revisit.check()
assert(!revisit.main.innerHTML.includes('Try again'))
assert(revisit.main.innerHTML.includes('Next in'))
assert.equal(revisit.delay(),5000)
assert.equal(revisit.rec(retryWord).miss,1)
assert.equal(revisit.rollup(1).answers,1)
revisit.advance()
assert.equal(revisit.state.pos,1)
assert.equal(revisit.state.retry,undefined)
assert.equal(revisit.state.recent.length,1)
const secondWord=revisit.current()
revisit.fill('oops');revisit.check();revisit.resume()
revisit.fill(secondWord);revisit.check()
assert.equal(revisit.state.pending,true)
assert.equal(revisit.rec(secondWord).streak,0)
assert.equal(revisit.rec(secondWord).miss,1)
revisit.resume()
assert.equal(revisit.state.pos,2)
revisit.go('Level Check');revisit.beginCheck()
for(let i=0;i<3;i++){
 revisit.fill('wrong');revisit.levelAnswer()
 if(i<2)revisit.levelAnswer()
}
assert.equal(revisit.state.level.health,4)
revisit.advance()
assert.equal(revisit.state.level.index,1)
assert.equal(revisit.state.level.health,4)
revisit.go('Practice')
revisit.answer(false)
const after=revisit.current()
revisit.advance()
assert.equal(revisit.current(),after)
console.log('PASS: two retries, automatic advance, first-try scoring and word-then-sentence audio')

const auto=open({})
auto.other()
now=realNow()
Date.now=()=>now
try{
 auto.fill(auto.current());auto.check()
 assert.equal(auto.delay(),5000)
 assert(auto.main.innerHTML.includes('class="nextSeconds">5</span>'))
 now+=4000;auto.tick()
 assert.equal(auto.node('.nextSeconds').textContent,1)
 assert.equal(auto.state.pos,0)
 now+=1000;auto.advance()
 assert.equal(auto.state.pos,1)
 auto.fill('???');auto.check()
 assert.equal(auto.delay(),null)
 auto.advance()
 assert.equal(auto.state.pos,1)
 auto.resume()
 auto.fill(auto.current());auto.check()
 assert.equal(auto.delay(),5000)
 auto.resume();auto.advance()
 assert.equal(auto.state.pos,2)
 auto.fill(auto.current());auto.check()
 auto.go('Progress');auto.advance()
 assert.equal(auto.state.pos,2)
 auto.go('Grammar');auto.fill(auto.grammarQuestion()[2]);auto.grammarNext()
 assert.equal(auto.delay(),5000)
 auto.go('Level Check');auto.beginCheck();auto.fill(auto.levelWord());auto.levelAnswer()
 assert.equal(auto.delay(),5000)
 auto.advance()
 assert.equal(auto.state.level.index,1)
}finally{Date.now=realNow}
console.log('PASS: five-second countdown, retry wait, early Next and page changes')

const gameSave={}
let letters=open(gameSave)
assert(open({},html,true).main.innerHTML.includes('Word Game'))
letters.go('Word Game')
assert.equal(letters.eligibleWords().length,0)
assert(letters.main.innerHTML.includes('Go to practice'))
function available(w,mastery){
 letters.state.records[letters.db[w].id]={mastery,seen:true,streak:mastery===1?3:1,attempted:true,done:mastery===1}
}
available('why',0)
available('who',1)
available("don't",.01)
available('Santa Claus',.99)
available('laugh',.33)
available('mystery',.67)
assert.deepEqual(letters.eligibleWords().sort(),["don't",'Santa Claus','laugh','mystery'].sort())
letters.wordGame()
const wholeWordData=app=>app.words.map(w=>{const r=app.rec(w);return [r.wordBase??r.mastery,r.streak,r.done,r.miss]})
const practiceBefore=wholeWordData(letters)
const queueBefore=letters.state.queue.slice()
for(const w of letters.words){
 const gaps=letters.letterChoices(w)
 assert(gaps.length>0)
 assert(gaps.every(i=>/^[a-z]$/i.test(w[i])))
}
now=realNow()
Date.now=()=>now
const stepGame=ms=>{for(let i=0;i<ms;i+=50){now+=50;letters.gameStep()}}
const active=()=>letters.state.dropGame.blocks
const answerBlock=b=>b.id[b.gap]
try{
 assert.equal(active().length,1)
 const firstBlock=active()[0]
 assert.equal(audio.at(-1).toLowerCase(),firstBlock.id)
 assert.equal(letters.dropSpeed(),'Normal')
 assert(letters.node('#wordLives').innerHTML.includes('aria-valuenow="5"'))
 const initialAudio=audio.length,initialCancels=letters.cancels()
 stepGame(3100)
 assert.equal(active().length,2)
 assert.notEqual(active()[0].lane,active()[1].lane)
 assert.equal(letters.cancels(),initialCancels)
 assert.equal(audio.length,initialAudio+1)
 assert(active()[1].row>0&&active()[0].row>active()[1].row)
 letters.toggleGame()
 const position=firstBlock.row
 stepGame(5000)
 letters.hitLetter(answerBlock(firstBlock))
 assert.equal(firstBlock.row,position)
 letters.toggleGame()
 stepGame(5850)
 assert(active().includes(firstBlock))
 assert.equal(letters.state.dropGame.missed,0)
 stepGame(50)
 assert(!active().includes(firstBlock))
 assert.equal(letters.state.dropGame.missed,1)
 assert(letters.node('#wordLives').innerHTML.includes('aria-valuenow="4"'))
 assert(letters.node('#wordLives').innerHTML.includes('0 cleared'))
 const wrong=[...'abcdefghijklmnopqrstuvwxyz'].find(c=>!active().some(b=>answerBlock(b)===c))
 for(let i=0;i<5;i++)letters.hitLetter(wrong)
 assert.equal(letters.state.dropGame.missed,1)
 assert.equal(letters.state.dropGame.errors,5)
 letters.changeSpeed('Hard')
 const boardSave=JSON.stringify(active())
 letters=open(gameSave);letters.go('Word Game')
 assert.equal(letters.dropSpeed(),'Hard')
 assert.equal(letters.state.dropGame.missed,1)
 assert.equal(JSON.stringify(active()),boardSave)
 stepGame(24000)
 assert.equal(letters.state.dropGame.missed,5)
 assert(letters.main.innerHTML.includes('Game Over'))
 assert.deepEqual(wholeWordData(letters),practiceBefore)
 assert.equal(Object.values(letters.state.records).reduce((n,r)=>n+(r.letters?.missed||0),0),5)
 assert.deepEqual(letters.state.queue,queueBefore)
 assert(!letters.main.innerHTML.includes('id="board"'))
 const final=JSON.stringify(letters.state.dropGame)
 stepGame(5000);letters.hitLetter('a')
 assert.equal(JSON.stringify(letters.state.dropGame),final)
 letters=open(gameSave);letters.go('Word Game')
 assert(letters.main.innerHTML.includes('Game Over'))
 letters.wordGame(true)
 assert.equal(letters.state.dropGame.missed,0)
 assert.equal(letters.state.dropGame.errors,0)
 assert.equal(active().length,1)
 available("don't",1);available('mystery',0);available('Santa Claus',0)
 letters.wordGame()
 assert.equal(active()[0].id,'laugh')
 const gap=active()[0].gap
 letters.hitLetter(answerBlock(active()[0]));stepGame(1100)
 assert.equal(active()[0].id,'laugh')
 assert.notEqual(active()[0].gap,gap)
 stepGame(5900)
 assert.equal(active().length,0)
 assert.equal(letters.state.dropGame.missed,1)
 stepGame(600)
 assert.equal(active().length,1)
 for(const w of letters.words.slice(0,25))available(w,.33)
 function checkSpacing(){
  const n=letters.state.dropGame.lanes
  const floors=Array(n).fill(4)
  for(const b of active()){
    assert(b.lane>=0&&b.lane<n&&b.row>=0&&b.row<3)
    assert(floors[b.lane]-b.row>=.99999)
    floors[b.lane]=b.row
  }
 }
 letters.wordGame(true)
 stepGame(4150);checkSpacing()
 assert.equal(new Set(active().map(x=>x.lane)).size,3)
 letters.narrow(true);stepGame(50);checkSpacing()
 assert.equal(new Set(active().map(x=>x.lane)).size,2)
 letters.narrow(false);stepGame(50);checkSpacing()
 function clearOne(){
   if(!active().length)stepGame(1050)
   const size=active().length
   letters.hitLetter(answerBlock(active()[0]))
   assert.equal(active().length,size-1)
 }
 for(const [mode,size,time] of [['Easy',10,12000],['Normal',15,9000],['Hard',20,6000]]){
   letters.changeSpeed(mode)
   letters.wordGame(true)
   assert.equal(letters.state.dropGame.target,size)
   assert.equal(letters.node('#gameProgress').max,size)
   const id=active()[0].id
   stepGame(time-50)
   assert.equal(active()[0].id,id)
   assert.equal(letters.state.dropGame.missed,0)
   stepGame(50)
   assert.equal(letters.state.dropGame.missed,1)
   letters.wordGame(true)
   for(let i=0;i<size;i++)clearOne()
   assert.equal(new Set(letters.state.dropGame.used.map(b=>b.id)).size,size)
   assert(letters.main.innerHTML.includes('All '+size+' words cleared!'))
   letters.wordGame(true)
   for(let i=0;i<size-1;i++)clearOne()
   stepGame(1000+time-50)
   assert.equal(letters.state.dropGame.missed,0)
   stepGame(50)
   assert(letters.main.innerHTML.includes('Round complete!'))
   assert(letters.main.innerHTML.includes((size-1)+' cleared'))
   assert.equal(letters.state.dropGame.missed,1)
 }
 letters.wordGame(true)
 for(let i=0;i<11;i++)clearOne()
 letters.changeSpeed('Easy')
 assert.equal(letters.state.dropGame.target,20)
 letters.wordGame(true)
 assert.equal(letters.state.dropGame.target,10)
 letters.state.dropSpeed='Fast'
 delete letters.state.dropGame.target
 letters.save()
 letters=open(gameSave);letters.go('Word Game')
 assert.equal(letters.dropSpeed(),'Hard')
 assert.equal(letters.state.dropGame.target,20)
 stepGame(4100)
 const old=letters.state.dropGame
 delete old.missed
 old.blocks.forEach(b=>b.row=3)
 letters.save()
 letters=open(gameSave);letters.go('Word Game')
 assert.equal(letters.state.dropGame.missed,0)
 checkSpacing()
 const normalBoard=JSON.stringify(letters.state.dropGame.blocks)
 letters.changeSpeed('Super Easy')
 assert.equal(letters.state.dropGame.target,10)
 assert.equal(active().length,1)
 assert(!letters.node('#wordLives').innerHTML.includes('role="meter"'))
 stepGame(14950)
 assert.equal(active().length,1)
 assert(!active()[0].parked)
 stepGame(50)
 assert.equal(active()[0].row,3)
 assert.equal(active()[0].parked,true)
 assert.equal(letters.state.dropGame.missed,0)
 stepGame(1000)
 assert.equal(active().length,2)
 assert.equal(active().filter(b=>!b.parked).length,1)
 const firstParked=active()[0].id
 stepGame(4500)
 const easyBoard=JSON.stringify(active())
 letters.changeSpeed('Hard')
 assert.equal(JSON.stringify(active()),normalBoard)
 letters.changeSpeed('Super Easy')
 assert.equal(JSON.stringify(active()),easyBoard)
 letters=open(gameSave);letters.go('Word Game')
 assert.equal(letters.dropSpeed(),'Super Easy')
 assert.equal(JSON.stringify(active()),easyBoard)
 letters.narrow(true)
 for(let n=0;n<120;n++){
   stepGame(1000)
   assert(active().filter(b=>!b.parked).length<=1)
   const floor=[4,4]
   for(const b of active()){
     assert(floor[b.lane]-b.row>=.99999)
     floor[b.lane]=b.row
   }
 }
 assert.equal(active().length,6)
 assert(active().every(b=>b.parked))
 assert.equal(active()[0].id,firstParked)
 assert.equal(letters.state.dropGame.missed,0)
 const wrongKey=[...'abcdefghijklmnopqrstuvwxyz'].find(c=>!active().some(b=>answerBlock(b)===c))
 letters.hitLetter(wrongKey)
 assert.equal(active().length,6)
 for(let n=0;n<10;n++){
   clearOne()
   stepGame(17500)
 }
 assert(letters.main.innerHTML.includes('All 10 words cleared!'))
 assert.equal(letters.state.dropGame.missed,0)
 letters.wordGame(true)
 assert.equal(active().length,1)
 assert.equal(letters.state.dropGame.used.length,1)
 console.log('PASS: Super Easy single falling block, persistent stack, no lives, format switches, resume and 10 clears')
 letters.go('Practice')
 assert(!letters.main.innerHTML.includes('id="board"'))
}finally{Date.now=realNow}
console.log('PASS: Normal start, simultaneous drops, touch-down removal, lives, game over, reload and replay')

const bonusSave={}
let bonus=open(bonusSave)
const seed=(word,mastery,streak)=>{bonus.state.records[word]={mastery,streak,done:false,attempted:true}}
seed('mystery',.33,1)
bonus.go('Word Game')
const gapBlock=bonus.state.dropGame.blocks[0]
bonus.hitLetter(answerBlock(gapBlock))
assert.equal(bonus.displayScore('mystery'),'0.33')
assert(bonus.letterBreakdown('mystery').includes('1 / 7'))
assert.equal(bonus.rec('mystery').streak,1)
assert.equal(bonus.recordLetter(gapBlock,true),0)
assert.equal(bonus.recordLetter(gapBlock,false),0)
assert.equal(bonus.displayScore('mystery'),'0.33')
for(let n=0;n<70;n++)bonus.recordLetter({id:'mystery',gap:n%7},true)
assert.equal(bonus.displayScore('mystery'),'0.36')
assert.equal(bonus.rec('mystery').streak,1)
assert(!bonus.rec('mystery').done)
bonus.save()
bonus=open(bonusSave)
assert.equal(bonus.displayScore('mystery'),'0.36')
assert(bonus.letterBreakdown('mystery').includes('0.33 + letters 0.03 = 0.36'))
assert.equal(bonus.rec('mystery').letters.cleared,72)
const history=bonus.rec('mystery')
bonus.grade(history,true)
assert.equal(history.mastery,.67)
assert.equal(bonus.gameBonus(history,'mystery'),0)
assert.equal(history.letters.cleared,72)
for(let gap=0;gap<7;gap++)bonus.recordLetter({id:'mystery',gap},true)
assert.equal(history.mastery,.72)
assert.equal(history.streak,2)
assert(!history.done)
bonus.grade(history,true)
assert(history.done)
assert.equal(history.mastery,1)
assert.equal(bonus.recordLetter(gapBlock,true),0)
for(const [start,end] of [[.01,.01],[.10,.11],[.79,.80],[.80,.80],[.99,.99]]){
 seed('yellow',start,2)
 for(let i=0;i<60;i++)bonus.recordLetter({id:'yellow',gap:i%6},true)
 const r=bonus.rec('yellow')
 assert.equal(r.mastery,end)
 assert.equal(r.streak,2)
 assert(!r.done)
 bonus.grade(r,false)
 assert.equal(r.mastery,Math.round(start*100*35/100)/100)
 assert.equal(r.streak,0)
}
bonus.go('Progress')
assert(bonus.main.innerHTML.includes('Words played'))
console.log('PASS: distinct positions, 10% and 0.05 caps, 0.80 ceiling, separate streak and persistent game statistics')
for(const [id,length] of [['go',2],['why',3],["don't",4],['mystery',7],['santa claus',10]]){
 seed(id,.67,2)
 const word=bonus.words.find(w=>bonus.db[w].id===id)
 const gaps=bonus.letterChoices(word)
 assert.equal(gaps.length,length)
 for(const [i,gap] of gaps.entries()){
   const block={id,gap}
   bonus.recordLetter(block,true)
   assert.equal(bonus.rec(word).mastery,(67+Math.round(5*(i+1)/length))/100)
   assert.equal(bonus.recordLetter(block,true),0)
   assert.equal(bonus.rec(word).streak,2)
   assert(!bonus.rec(word).done)
 }
 assert.equal(bonus.displayScore(word),'0.72')
 bonus.recordLetter({id,gap:gaps[0]},false)
 assert.equal(bonus.rec(word).mastery,(67+Math.round(5*(length-1)/length))/100)
}
seed('mystery',.33,1)
bonus.recordLetter({id:'mystery',gap:1},true)
bonus.recordLetter({id:'mystery',gap:2},true)
assert.equal(bonus.displayScore('mystery'),'0.34')
const oldLetterSave=JSON.parse(bonus.encode())
oldLetterSave.records.mystery.mastery=.35
const recalculated=open({[key]:JSON.stringify(oldLetterSave)})
assert.equal(recalculated.displayScore('mystery'),'0.34')
assert.equal(recalculated.rec('mystery').wordBase,.33)
assert.deepEqual(recalculated.rec('mystery').letters.positions,[1,2])
console.log('PASS: length-weighted credit, cumulative rounding, punctuation, old save recalculation')

const journalStore={}
now=new Date(2027,1,5,23,59,50).getTime()
Date.now=()=>now
try{
 let journal=open(journalStore)
 journal.studyEvent();journal.other()
 now+=5000
 journal.answer()
 const day1=journal.dayKey(now)
 assert.equal(journal.state.days[day1].learning.newWords,1)
 assert.equal(journal.state.days[day1].learning.correct,1)
 now+=10000
 const day2=journal.dayKey(now)
 journal.answer(false)
 journal.go('Grammar')
 journal.fill(journal.grammarQuestion()[2]);journal.grammarNext()
 journal.go('Level Check');journal.beginCheck()
 journal.fill(journal.levelWord());journal.levelAnswer()
 journal.go('Progress')
 const day=journal.state.days[day2]
 assert.equal(journal.state.days[day1].studyMs,10000)
 assert.equal(day.studyMs,5000)
 assert.equal(day.learning.newWords,1)
 assert.equal(day.learning.correct,0)
 assert.equal(day.learning.grammarCorrect,1)
 assert.equal(day.learning.checkCorrect,1)
 assert.equal(day.answers,3)
 assert(journal.main.innerHTML.includes('Daily progress'))
 assert(journal.main.innerHTML.includes('By difficulty'))
 assert(journal.main.innerHTML.includes(day1))
 journal.changeHistory(day1)
 assert(!journal.node('#daily').innerHTML.includes('<th scope="row">'+day2))
 journal.go('Word Game');journal.changeSpeed('Super Easy')
 function advanceDayGame(ms){for(let t=0;t<ms;t+=50){now+=50;journal.gameStep()}}
 function clearCurrent(){
   const block=journal.state.dropGame.blocks[0]
   journal.hitLetter(block.id[block.gap])
 }
 advanceDayGame(1000)
 journal.toggleGame()
 advanceDayGame(20000)
 journal.toggleGame()
 const currentBlock=journal.state.dropGame.blocks[0]
 journal.hitLetter(currentBlock.id[currentBlock.gap]==='x'?'z':'x')
 for(let i=0;i<10;i++){clearCurrent();if(i!==9)advanceDayGame(1000)}
 const saved=day.games['Super Easy']
 assert.equal(saved.cleared,10)
 assert.equal(saved.time,10000)
 assert.equal(saved.errors,1)
 assert.equal(saved.won,1)
 journal=open(journalStore)
 journal.go('Word Game');journal.go('Progress')
 assert.equal(journal.state.days[day2].games['Super Easy'].won,1)
 journal.go('Word Game');journal.changeSpeed('Hard')
 advanceDayGame(40000)
 const all=journal.sumGames([journal.state.days[day2]])
 assert.equal(all.won,1)
 assert.equal(all.lost,1)
 assert.equal(all.missed,5)
 assert.equal(all.cleared,10)
 assert.equal(all.errors,1)
 journal.go('Practice')
 journal.state.records[journal.db[journal.current()].id]={attempted:true,streak:2,mastery:.67}
 journal.answer()
 assert.equal(journal.state.days[day2].learning.mastered,1)
 assert.equal(journal.state.days[day2].learning.reviews,1)
}finally{Date.now=realNow}
console.log('PASS: local dates, active time, daily first tries, mastery, game outcomes, paused time and reload')

const childPage=open({})
function blocked(type,target){
 let cancelled=false
 const e={target,preventDefault(){cancelled=true}}
 for(const handler of childPage.handlers[type])handler(e)
 return cancelled
}
const answerBox={closest:selector=>selector.includes('input')?answerBox:null}
const sentencePart={closest:()=>null}
assert(blocked('contextmenu',sentencePart))
assert(blocked('contextmenu',answerBox))
assert(blocked('selectstart',sentencePart))
assert(blocked('selectstart',{nodeType:3,parentElement:sentencePart}))
assert(!blocked('selectstart',answerBox))
assert(!blocked('selectstart',{nodeType:3,parentElement:answerBox}))
assert(html.includes('-webkit-touch-callout:none'))
assert(html.includes('body input,body textarea{-webkit-user-select:text;user-select:text}'))
console.log('PASS: page menu and selection blocked, answer selection allowed')

const kidSave={}
let kid=open(kidSave,html,true)
assert.equal(kid.getPage(),'Home')
assert(kid.kids())
assert(kid.main.innerHTML.includes('Word Game'))
assert(kid.node('header').innerHTML.includes('Hold 3s'))
function hold(name){
 const btn={dataset:{hold:name},classList:{add(){},remove(){}}}
 kid.startHold({type:'pointerdown',button:0,pointerId:1,target:{closest:()=>btn},preventDefault(){}})
}
function tapAllowed(){
 let allowed=true
 const button={dataset:{},closest:()=>null}
 kid.guardClick({target:{closest:()=>button},preventDefault(){},stopImmediatePropagation(){allowed=false}})
 return allowed
}
now=realNow()
Date.now=()=>now
try{
 hold('Parents');assert.equal(kid.delay(),3000)
 kid.cancelHold();kid.advance()
 assert.equal(kid.getPage(),'Home')
 kid.go('Progress')
 assert(!kid.main.innerHTML.includes('Restore backup'))
 hold('Parents');now+=3000;kid.advance()
 assert.equal(kid.getPage(),'Parents')
 assert(kid.main.innerHTML.includes('Restore backup'))
 kid.setKids(false)
 assert(!open({...kidSave},html,true).kids())
 kid.setKids(true)
 assert.equal(open(kidSave,html,true).getPage(),'Home')
 kid.go('Practice')
 assert(!kid.main.innerHTML.includes('id="unit"'))
 assert(!kid.node('header').innerHTML.includes('nav'))
 now+=1000
 let prevented=false
 kid.protectEnter({key:'Enter',repeat:true,target:{tagName:'BUTTON',closest:()=>null},preventDefault(){prevented=true},stopImmediatePropagation(){}})
 assert(prevented)
 for(let i=0;i<3;i++){if(tapAllowed())kid.resume();now+=100}
 assert.equal(kid.state.pos,1)
 now+=500
 kid.other()
 kid.fill(kid.current());kid.node('.answer').oninput()
 assert(kid.node('#skipAnswer').hidden)
 kid.checkOnly()
 assert.equal(kid.state.pending,undefined)
 assert.equal(kid.rollup(1).answers,0)
 kid.fill('');kid.node('.answer').oninput()
 assert(!kid.node('#skipAnswer').hidden)
 const unknown=kid.current()
 kid.checkOnly()
 assert.equal(kid.delay(),60000)
 assert(kid.main.innerHTML.includes('class="studyMinute" role="status">'+unknown+'<'))
 assert.equal(kid.node('.studyTime').textContent,'1:00')
 kid.resume()
 assert.equal(kid.state.pending,false)
 now+=20000;kid.tick()
 assert.equal(kid.node('.studyTime').textContent,'0:40')
 hold('Home');assert.equal(kid.delay(),1500)
 now+=1500;kid.advance()
 assert.equal(kid.getPage(),'Home')
 now+=80000
 kid=open(kidSave,html,true)
 kid.go('Practice')
 assert.equal(kid.delay(),38500)
 now+=38500;kid.advance()
 assert.equal(kid.state.retry,1)
 assert.equal(kid.state.pending,undefined)
 assert.equal(kid.current(),unknown)
 assert.equal(kid.node('.answer').value,'')
 assert.equal(kid.node('.countdown').textContent,'3:00')
 kid.fill(unknown);kid.check()
 assert.equal(kid.rec(unknown).streak,0)
 assert.equal(kid.rec(unknown).miss,1)
 assert.equal(kid.rollup(1).answers,1)
 now+=999;assert(!tapAllowed())
 now+=1;assert(tapAllowed())
 kid.resume()
 kid.fill('abc');kid.node('.answer').oninput()
 const pausedWord=kid.current()
 kid.go('Words');kid.previewWord('who');kid.add()
 assert.equal(kid.current(),pausedWord)
 assert.equal(kid.node('.answer').value,'abc')
 kid.go('Grammar')
 kid.fill('li');kid.node('.answer').oninput()
 kid.topic(kid.state.grammar.topic)
 assert.equal(kid.state.grammar.typed,'li')
 kid.fill('');kid.node('.answer').oninput();kid.grammarNext(true)
 assert.equal(kid.delay(),60000)
 now+=60000;kid.advance()
 assert.equal(kid.state.grammar.retry,1)
 kid.go('Level Check');kid.beginCheck();kid.levelAnswer(true)
 assert.equal(kid.delay(),60000)
 now+=60000;kid.advance()
 assert.equal(kid.state.level.retry,1)
 assert.equal(kid.state.level.health,4)
 kid.state.records.laugh={mastery:.33,streak:1,attempted:true}
 kid.go('Word Game')
 assert(kid.main.innerHTML.includes('id="difficulty" disabled'))
 const b=kid.state.dropGame.blocks[0],letter=b.id[b.gap]
 kid.gameKey(letter==='a'?'z':'a')
 kid.gameKey(letter)
 assert.equal(kid.state.dropGame.blocks.length,1)
 now+=500;kid.gameKey(letter)
 assert.equal(kid.state.dropGame.blocks.length,0)
 kid.toggleGame();kid.go('Word Game')
 assert.equal(kid.node('#pauseGame').textContent,'Resume')
}finally{Date.now=realNow}
console.log('PASS: Kids Mode gates, debounce, 60-second automatic retry, score isolation, progress, paused game and cooldown')
