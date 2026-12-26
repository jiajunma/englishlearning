"""Build short passage candidates from Gutenberg plain text files named by ebook number."""
import pathlib,re,json,sys,hashlib
here=pathlib.Path(__file__).parent
manifest=here/'sources.json'
books=json.loads(manifest.read_text()) if manifest.exists() else {}
lines=[]
for i in [25610,76703,3163,205,19994,11,12,55,289,113,514,2591,23661,236]:
 raw=(pathlib.Path(sys.argv[1])/str(i)).read_bytes()
 text=raw.decode('utf-8-sig').replace('\r','')
 title=re.search('^Title: (.+)',text,re.M)[1]
 author=re.search('^Author: (.+)',text,re.M)[1]
 if i==2591:author='Jacob and Wilhelm Grimm'
 books[str(i)]=dict(author=author,title=title,url=f'https://www.gutenberg.org/ebooks/{i}',sha256=hashlib.sha256(raw).hexdigest())
 start=text.index('\n',text.index('*** START OF'))+1
 stop=text.index('*** END OF',start)
 poem=i in (25610,76703)
 if poem:start=sum(map(len,text.splitlines(True)[:280 if i==25610 else 335]))
 seen=set()
 for m in re.finditer(r'[^\n]+' if poem else r'[^.!?\n]+(?:\n(?=\S)[^.!?\n]+)*[.!?]',text[start:stop]):
  t=' '.join(m[0].split()).strip('“”" _')
  if t in seen or not 3<=len(t.split())<=12 or not re.match(r'^[A-Z][a-z ,;:.!?’‘—A-Z\x27-]+$',t) or t.isupper():continue
  if not poem and ('“' in t or t.endswith(('Mr.','Mrs.','Dr.'))):continue
  if re.search(r'\b(Gutenberg|Illustration|CHAPTER|Transcriber)\b',t):continue
  seen.add(t)
  lines.append([i,start+m.start(),t])
(here/'sources.json').write_text(json.dumps(books,ensure_ascii=False,indent=2)+'\n')
(here/'candidates.tsv').write_text('book\toffset\ttext\n'+''.join(f'{i}\t{p}\t{t}\n' for i,p,t in lines))
