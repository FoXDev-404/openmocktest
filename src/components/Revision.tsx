'use client';

import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, Bookmark, BookOpenCheck, CalendarDays, Check, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { API_ROUTES, ROUTES, resultPath } from '@/config/routes';
import { setGuestBookmark } from '@/lib/review-bookmarks';
import { markRevised, readRevision, recordRevision, type RevisionItem } from '@/lib/revision';
import { revisionCopy } from '@/lib/i18n';
import type { Lang, PublicQuestion } from '@/types/domain';
import { requestData } from './home/usePractice';
import { ResultHeader } from './ResultHeader';
import { ResultFooter } from './ResultFooter';
import { RichText } from './RichText';

const filters = ['all', 'due', 'wrong', 'marked', 'bookmarked', 'weak'] as const;
type Filter = typeof filters[number];
type Recall = { prompt: Pick<PublicQuestion, 'textEn'|'textHi'|'optionsEn'|'optionsHi'|'passageEn'|'passageHi'|'imageUrl'> &
  {titleEn:string; titleHi:string} };
type Answer = {correct:boolean; correctIndex:number; explanationEn:string|null; explanationHi:string|null};
type Outcome = 'correct'|'incorrect'|'skipped';
const date = (time:number, lang:Lang) => new Date(time).toLocaleDateString(lang === 'en' ? 'en-IN' : 'hi-IN',
  { day:'numeric', month:'short', year:'numeric', timeZone:'Asia/Kolkata' });
const chapter = (item:RevisionItem, lang:Lang) =>
  (lang === 'hi' ? item.chapterNameHi : item.chapterNameEn) || item.chapterNameEn || item.chapterNameHi || item.sectionCode;
const sectionLabel = (code:string, lang:Lang) =>
  /^[A-Z]$/.test(code) ? `${revisionCopy[lang].part} ${code}` : code;
const paperDisplay = (item:RevisionItem) => {
  const short = item.examSlug && item.testSlug.startsWith(item.examSlug + '-')
    ? item.testSlug.slice(item.examSlug.length + 1)
    : item.testSlug;
  const label = short.replaceAll('-', ' ');
  return item.examName ? `${item.examName} · ${label}` : label;
};

function Exercise({item, lang, advance, last, onBookmarkChange}:{
  item:RevisionItem;
  lang:Lang;
  advance:(outcome:Outcome)=>void;
  last:boolean;
  onBookmarkChange:(id:string, saved:boolean)=>void;
}) {
  const c = revisionCopy[lang];
  const [selected, select] = useState<number>();
  const [due, setDue] = useState<number>();
  const [bookmarked, setBookmarked] = useState(item.bookmarked);
  const payload = {id:item.id,testSlug:item.testSlug};
  const question = useQuery({
    queryKey: ['revision',item.testSlug,item.id],
    queryFn: () => requestData<Recall>(API_ROUTES.revision, payload),
    retry:false, refetchOnWindowFocus:false, refetchOnReconnect:false,
  });
  const grade = useMutation({
    mutationFn:(choice:number) => requestData<{answer:Answer}>(API_ROUTES.revision,{...payload,selected:choice}),
    onSuccess:({answer}) => {
      try { setDue(recordRevision(window.localStorage,item.id,answer.correct).dueAt); }
      catch { setDue(0); }
    },
  });
  const answer = grade.data?.answer;
  const q = question.data?.prompt;
  if (!q) return question.isPending ? <p role="status">{c.load}</p> : (
    <div role="alert" className="rev-empty"><p>{c.error}</p>
      <div className="rev-actions">
        <button type="button" onClick={() => void question.refetch()}>{c.retry}</button>
        <button type="button" onClick={() => advance('skipped')}>{c.skip}</button>
      </div>
    </div>
  );
  const hi = Boolean(q.optionsHi && q.textHi && (lang === 'hi' || !q.textEn));
  const explanation = (hi ? answer?.explanationHi : answer?.explanationEn) || answer?.explanationEn || answer?.explanationHi;
  function toggleBookmark() {
    const next = !bookmarked;
    setBookmarked(next);
    onBookmarkChange(item.id, next);
  }
  return <article className="rev-exercise">
    <p className="rev-meta">{hi ? q.titleHi : q.titleEn} · {c.question} {item.number}</p>
    <h2>{chapter(item,lang)}</h2>
    <div lang={hi ? 'hi':'en'}>
      <RichText questionProse html={(hi?q.passageHi:q.passageEn) ?? ''}/>
      <RichText questionProse className="rev-question" html={(hi?q.textHi:q.textEn) ?? ''}/>
      {q.imageUrl && <Image className="bg-white max-w-full h-auto" src={q.imageUrl} width={420} height={250} unoptimized alt={c.diagram}/>}
      <div className="rev-options">{(hi?q.optionsHi:q.optionsEn)?.map((html,i) => (
        <button type="button" key={i} aria-pressed={i===selected} disabled={Boolean(answer) || grade.isPending}
          data-state={answer ? i===answer.correctIndex?'correct':i===selected?'incorrect':'' : ''}
          onClick={()=>select(i)}><b>{'ABCD'[i]}</b><RichText questionProse html={html}/></button>
      ))}</div>
    </div>
    {grade.isError && <p role="alert">{c.error}</p>}
    {answer && <div role="status" className="rev-feedback">
      <strong>{answer.correct?c.correct:c.incorrect} · {c.choice} {'ABCD'[answer.correctIndex]}</strong>
      {explanation && <RichText html={explanation} questionProse/>}
      <p>{due ? c.again+' · '+date(due,lang) : c.storage}</p>
    </div>}
    <div className="rev-actions">
      <button type="button" aria-pressed={bookmarked} onClick={toggleBookmark}>
        <Bookmark size={16} aria-hidden="true" />
        {bookmarked ? c.unbookmark : c.bookmark}
      </button>
      {answer ? <button type="button" className="rev-primary" onClick={()=>advance(answer.correct?'correct':'incorrect')}>{last?c.done:c.next}<ArrowRight size={18}/></button> :
        <><button type="button" disabled={grade.isPending} onClick={()=>advance('skipped')}>{c.skip}</button>
        <button type="button" className="rev-primary" disabled={selected===undefined || grade.isPending}
          onClick={()=>{if(selected!==undefined) grade.mutate(selected);}}>{grade.isPending?c.load:grade.isError?c.retry:c.check}</button></>}
    </div>
  </article>;
}

export function Revision() {
  const [lang,setLang] = useState<Lang>('en');
  const c = revisionCopy[lang];
  const [items,setItems] = useState<RevisionItem[]>();
  const [denied,setDenied] = useState(false);
  const [notice,setNotice] = useState('');
  const [filter,setFilter] = useState<Filter>('all');
  const [exam,setExam] = useState('');
  const [subject,setSubject] = useState('');
  const [topic,setTopic] = useState('');
  const [query,setQuery] = useState('');
  const [limit,setLimit] = useState(10);
  const [visible,setVisible] = useState(20);
  const [queue,setQueue] = useState<RevisionItem[]>([]);
  const [outcomes,setOutcomes] = useState<Outcome[]>([]);
  const current = queue[outcomes.length];

  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = 'en';
    };
  }, [lang]);

  const refresh = useCallback(() => {
    try { setItems(readRevision(window.localStorage)); setDenied(false); }
    catch { setDenied(true); }
  }, []);

  useEffect(()=>{
    if(queue.length) return;
    refresh();
    window.addEventListener('focus',refresh);
    window.addEventListener('storage',refresh);
    const timer = window.setInterval(refresh,60000);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('storage',refresh);};
  },[queue,refresh]);
  useEffect(()=>{ if(queue.length) document.getElementById('rev-heading')?.focus(); },[queue,outcomes]);

  const rows = items ?? [];
  const exams = new Map(rows.flatMap(i => i.examSlug && i.examName ? [[i.examSlug, i.examName] as const] : []));
  const scoped = exam ? rows.filter(i=>i.examSlug === exam) : rows;
  const subjects = [...new Set(scoped.map(i=>i.sectionCode))];
  const topics = new Map(scoped.filter(i=>i.chapterSlug && (!subject || subject===i.sectionCode)).map(i=>[i.chapterSlug,chapter(i,lang)]));
  const matches = scoped.filter(i=>(filter==='all'||i[filter]) && (!subject || i.sectionCode===subject) &&
    (!topic || i.chapterSlug===topic) && [i.chapterNameEn,i.chapterNameHi,i.examName,i.testSlug.replaceAll('-',' '),i.sectionCode]
      .join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  function begin(group:RevisionItem[]){setQueue(group);setOutcomes([]);setNotice('');}
  function reset(){setQuery('');setExam('');setTopic('');setSubject('');setFilter('all');setVisible(20);}
  function handleBookmark(id:string, saved:boolean) {
    try {
      setGuestBookmark(id, saved, window.localStorage);
      setNotice('');
      refresh();
    } catch {
      setNotice(c.storage);
    }
  }
  function handleMarkRevised(id:string) {
    try {
      markRevised(window.localStorage, id);
      setNotice(c.revisedNotice);
      refresh();
    } catch {
      setNotice(c.storage);
    }
  }

  return <div className="rev-page" lang={lang}>
    <ResultHeader signInHref={`${ROUTES.login}?next=${encodeURIComponent(ROUTES.revision)}`} activeNavHref={ROUTES.revision} lang={lang} onLanguageChange={setLang}/>
    <main className="rev-wrap">
      <div className="rev-heading">
        <div><p className="rev-meta"><BookOpenCheck size={17} aria-hidden="true"/> {c.device}</p>
          <h1 tabIndex={-1} id="rev-heading">{queue.length && !current?c.summary:c.title}</h1></div>
        {current && <button type="button" onClick={()=>begin([])}>{c.close}</button>}
      </div>
      {queue.length>0 ? <section className="rev-sheet">
        {current ? <>
          <p className="rev-meta">{c.question} {outcomes.length+1} / {queue.length}</p>
          <progress value={outcomes.length+1} max={queue.length}/>
          <Exercise key={current.id} lang={lang} item={current} last={outcomes.length+1===queue.length}
            onBookmarkChange={handleBookmark}
            advance={value=>setOutcomes(prev=>[...prev,value])}/>
        </> : <>
          <div className="rev-stats">{(['correct','incorrect','skipped'] as const).map(k=><div key={k}><strong>{outcomes.filter(o=>o===k).length}</strong>{c[k]}</div>)}</div>
          <p>{c.method}</p>
          <button type="button" className="rev-primary" onClick={()=>begin([])}>{c.close}</button>
        </>}
      </section> : denied ? <p role="alert">{c.storage}</p> : !items ? <p role="status">{c.load}</p> : <>
        <p className="rev-intro">{c.detail}</p>
        {notice && <p role="status" className="rev-intro">{notice}</p>}
        {!rows.length ? <div className="rev-sheet rev-empty"><CalendarDays size={32} aria-hidden="true"/><h2>{c.empty}</h2>
          <Link className="rev-primary" href={ROUTES.rrbNtpcGraduatePyq}>{c.paper}<ArrowRight size={18}/></Link></div> :
          <div className="rev-grid">
            <section className="rev-sheet">
              <div className="rev-tabs">{filters.map(key=><button type="button" key={key} aria-pressed={filter===key}
                onClick={()=>{setFilter(key);setVisible(20);}}>{c[key]} <span>{key==='all'?scoped.length:scoped.filter(i=>i[key]).length}</span></button>)}</div>
              <div className="rev-fields">
                <input aria-label={c.search} type="search" placeholder={c.search} value={query} onChange={e=>setQuery(e.target.value)}/>
                <select aria-label={c.exam} value={exam} onChange={e=>{setExam(e.target.value);setSubject('');setTopic('');}}>
                  <option value="">{c.exam}</option>{[...exams].map(([slug,name])=><option key={slug} value={slug}>{name}</option>)}</select>
                <select aria-label={c.subject} value={subject} onChange={e=>{setSubject(e.target.value);setTopic('');}}>
                  <option value="">{c.subject}</option>{subjects.map(code=><option key={code} value={code}>{sectionLabel(code,lang)}</option>)}</select>
                <select aria-label={c.chapter} value={topic} onChange={e=>setTopic(e.target.value)}>
                  <option value="">{c.chapter}</option>{[...topics].map(([slug,name])=><option key={slug} value={slug??''}>{name}</option>)}</select>
              </div>
              {!matches.length && <div role="status" className="rev-empty"><p>{c.none}</p><button type="button" onClick={reset}>{c.clear}</button></div>}
              {matches.slice(0,visible).map(i=><div key={i.id} className="rev-row">
                <div><strong>{chapter(i,lang)}</strong>
                  <p>{paperDisplay(i)} · {c.question} {i.number}</p>
                  <p>{(['wrong','marked','bookmarked','weak'] as const).filter(k=>i[k]).map(k=>c[k]).join(' · ')}</p>
                  <div className="rev-row-links">
                    <Link href={resultPath(i.testSlug)}>{c.retryPaper}</Link>
                  </div>
                </div>
                <div className="rev-row-actions">
                  {i.bookmarked && (
                    <button type="button" onClick={() => handleBookmark(i.id, false)}>
                      {c.unbookmark}
                    </button>
                  )}
                  {(i.wrong || i.marked || i.weak) && (
                    <button type="button" onClick={() => handleMarkRevised(i.id)}>
                      <Check size={15} aria-hidden="true" />
                      {c.markRevised}
                    </button>
                  )}
                  <button type="button" onClick={()=>begin([i])}>{i.due?c.review:i.schedule?date(i.schedule.dueAt,lang):c.today}<ChevronRight size={18}/></button>
                </div>
              </div>)}
              {matches.length>visible && <button type="button" className="rev-more" onClick={()=>setVisible(visible+20)}>{c.more}</button>}
            </section>
            <aside className="rev-sheet"><div className="rev-stats">
              <div><strong>{matches.filter(i=>i.due).length}</strong>{c.due}</div>
              <div><strong>{matches.filter(i=>!i.due).length}</strong>{c.later}</div></div>
              <label>{c.count}<select value={limit} onChange={e=>setLimit(Number(e.target.value))}>
                {[5,10,20,50].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
              <button type="button" className="rev-primary" disabled={!matches.length} onClick={()=>begin(matches.slice(0,limit))}>
                {c.start} ({Math.min(matches.length,limit)}) <ArrowRight size={17}/></button>
              <p>{c.method}</p><p>{c.weakRule}</p>
            </aside>
          </div>}
      </>}
    </main>
    <ResultFooter lang={lang}/>
  </div>;
}
