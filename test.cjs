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
  `return {choose,unitWords,unitName,totals,grammarItems,grammarQuestion,topic,grammarNext,hearGrammar,fill(v){$(".answer").value=v},refs,prompts,db,state,begin,current,rec,status,words,card,encode,decode,save,go,main,
   sentence,speak,checkOnly(){check(true)},resume(){next()},answer(ok=true){if(state.stage){$('.answer').value=ok?current():'???';next()}next()}}`)(document,{speechSynthesis:speech},localStorage,speech,Utterance)
}
const store={}
let app=open(store)
assert.equal(app.state.test,'welcome')
assert.equal(app.words.length,420)
for(const w of app.words)assert(app.card(w).includes('<mark>'),w)
const sourceLines=new Set(require('node:fs').readFileSync(__dirname+'/corpus/candidates.tsv','utf8').split('\n'))
for(const {id,line} of Object.values(app.db)){
 assert(sourceLines.has([...app.refs[id],line].join('\t')),id)
}
for(const [id,[line,b,o]] of Object.entries(app.prompts)){
 assert(sourceLines.has([b,o,line].join('\t')),id)
 assert.notEqual(line,app.db[id].line)
}
app.begin(true)
assert.deepEqual(app.state.queue.slice(0,5),['why','which','what','that','laugh'])
assert.equal(new Set(app.state.queue).size,20)
for(let i=0;i<20;i++){
 if(i===7){app=open(store);assert.equal(app.state.pos,7)}
 const w=app.current(),line=app.sentence(w)
 assert(app.main.innerHTML.includes('______'),w)
 assert.equal(audio.at(-1),line+' ... '+w)
 app.speak()
 assert.equal(audio.at(-1),line+' ... '+w)
 app.answer(i>2)
}
assert.equal(app.state.test,'fill')
assert.equal(app.state.queue.length,17)
for(let i=0;i<17;i++)app.answer(i>0)
app=open(store)
assert.equal(app.state.test,'result')
assert.deepEqual(app.state.assessment,{total:20,correct:17,confirmed:16})
app.begin(false)
assert(app.state.queue.includes('why'))
assert(!app.state.queue.includes('laugh'))
for(let i=0;app.current();i++){assert(i<1500);app.answer()}
assert.deepEqual([...app.unitWords.values()].map(a=>a.length),[220,200])
app.choose('Unit 2 · Everyday English')
for(let i=0;app.current();i++){assert(i<650);app.answer()}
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
 open(broken).begin(false)
 assert.equal(broken[key],raw)
}
const paused={}
app=open(paused);app.begin(true);app.checkOnly()
app=open(paused);app.resume()
assert.equal(app.state.pos,1)
assert.equal(app.rec('why').miss,1)
assert.equal(app.rec('why').mastery,0)
app.answer()
assert.equal(app.rec('which').mastery,.7)
assert.equal(open(paused).rec('which').mastery,.7)
assert.equal(app.state.pending,undefined)
const first=open(store),later=open(store)
later.state.round++;later.save()
assert.equal(first.save(),false)
app=open({});app.begin(true)
for(let i=0;i<20;i++)app.answer(false)
assert.equal(app.state.test,'result')
assert.equal(app.state.assessment.correct,0)
console.log('PASS: assessment, all 420 words, migration, changed vocabulary, recovery and stale tabs')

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
assert.equal(gram.state.test,'welcome')
console.log('PASS: 46 original grammar lines, answer masking, audio prompts and resume')
const learner=open({})
learner.begin(true)
for(let i=0;i<20;i++)learner.answer(false)
learner.begin(false)
assert(learner.state.queue.includes('laugh'))
assert(learner.state.queue.filter(w=>['who','when','why','what','which','how','where'].includes(w)).length<=2)
for(const w of ['I','a','the'])assert.equal(learner.status(w),'Mastered')
const encountered=new Set()
for(let i=0;i<75;i++){encountered.add(learner.current());learner.answer()}
assert(['why','which','what','that','laugh'].every(w=>encountered.has(w)))
console.log('PASS: personalised entry, balanced rolling review')
const illustrated=app.words.filter(w=>app.card(w).includes('class="sketch"'))
assert.deepEqual(illustrated.sort(),['bell','boat','jump','laugh','nest','sing'])
for(const w of illustrated)assert.match(app.card(w),/data-pos="(noun|verb)"/)
const quiz=open({})
quiz.begin(true)
for(let n=0;n<40;n++){
 assert(!quiz.main.innerHTML.includes('class="sketch"'))
 quiz.answer()
}
console.log('PASS: selected nouns and verbs only, no picture cues in assessment')
const unitStore={}
let u=open(unitStore)
const [one,two]=u.unitWords.keys()
assert.deepEqual([...u.unitWords.values()].flat().sort(),[...u.words].sort())
assert.equal(u.unitName(),one)
assert.deepEqual(u.totals(one),[3,220])
u.begin(false)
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
console.log('PASS: 220 + 200 words, unit switching, progress and legacy queue migration')
