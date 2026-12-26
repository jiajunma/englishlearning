// Run with node test.cjs. Isolated state and markup checks, no browser or user data.
const assert = require('node:assert/strict')
const html = require('node:fs').readFileSync(__dirname+'/index.html','utf8')
const key='wordwell.progress'
const audio=[]
function open(store,src=html){
 const speech={cancel(){},speak(u){audio.push(u.text)}}
 function Utterance(text){this.text=text}
 const nodes={'#words':{textContent:src.split('text/plain">')[1].split('</script>')[0]}}
 const document={querySelector(s){return nodes[s]??={value:"",focus(){}}},addEventListener(){}}
 const localStorage={getItem(k){return store[k]??null},setItem(k,v){store[k]=v}}
 return Function('document','window','localStorage','speechSynthesis','SpeechSynthesisUtterance',src.split('<script>')[1].split('</script>')[0]+
  `return {choose,unitWords,unitName,totals,grammarItems,grammarQuestion,topic,grammarNext,hearGrammar,fill(v){$(".answer").value=v},refs,prompts,db,state,beginCheck,levelAnswer,levelWord,current,rec,status,words,card,encode,decode,save,go,main,
   sentence,speak,checkOnly(){check(true)},resume(){next()},answer(ok=true){if(state.stage){$('.answer').value=ok?current():'???';next()}next()}}`)(document,{speechSynthesis:speech},localStorage,speech,Utterance)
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
 assert(app.main.innerHTML.includes('______'))
 assert(!app.main.innerHTML.includes('class="sketch"'))
 app.fill(i<3||i===20?'???':w);app.levelAnswer();app.levelAnswer()
}
assert.equal(app.state.level.phase,3)
assert.equal(app.state.level.right.length,17)
assert.equal(app.state.level.confirmed,16)
assert.equal(JSON.stringify(app.state.records),initial)
app.go('Practice')
assert.equal(app.current(),'why')
for(let i=0;app.current();i++){assert(i<1500);app.answer()}
assert.deepEqual([...app.unitWords.values()].map(a=>a.length),[220,200,210,210,208,240])
for(const unit of [...app.unitWords.keys()].slice(1)){
 app.choose(unit)
 for(let i=0;app.current();i++){
  assert(i<750)
  assert(app.unitWords.get(unit).includes(app.current()))
  if(app.state.stage===2)assert(app.main.innerHTML.includes('______'),app.current())
  app.answer()
 }
 assert.equal(app.totals(unit)[0],app.totals(unit)[1])
}
assert(app.words.every(w=>app.rec(w).done))
const migrated={'wordwell-dolch-1':JSON.stringify({records:{I:{done:true},little:{miss:2,due:3,streak:1}},queue:['little'],pos:0,stage:1,round:2})}
app=open(migrated)
assert.equal(app.state.stage,1)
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
app=open(paused);app.resume()
assert.equal(app.state.pos,1)
assert.equal(app.rec('why').miss,1)
assert.equal(app.rec('why').mastery,0)
app.answer()
assert.equal(app.rec('what').mastery,.7)
assert.equal(open(paused).rec('what').mastery,.7)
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
gram.grammarNext()
for(let i=0;i<3;i++){
 gram.topic(i)
 let steps=0
 while(gram.grammarQuestion()){
  assert(++steps<50)
  const q=gram.grammarQuestion()
  assert(gram.main.innerHTML.includes('______'))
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
assert.equal(u.state.stage,1)
assert.equal(u.current(),word)
for(let i=0;i<9;i++)u.answer()
assert.deepEqual(u.totals(two),[5,200])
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
