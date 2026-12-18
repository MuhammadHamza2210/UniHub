import {useState,useEffect,useRef} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {Search, X, Bookmark, SlidersHorizontal, CalendarDays, MapPin, Ticket, Sun, Moon, BookOpen, Users, Trophy, Briefcase, Radio, Palette} from 'lucide-react'
import {get} from '../lib/api.js'
import {searchPlaces} from '../lib/campus.js'
import {useAuth} from '../lib/auth.jsx'
import {usePrefs} from '../lib/prefs.jsx'
import {fmtDay,fmtTime,dayKey} from '../lib/format.js'
const categories=['workshop','seminar','society','career','sports','cultural']
const icons=[BookOpen,Radio,Users,Briefcase,Trophy,Palette]
const colors=['#244bba','#6943a6','#087365','#b34523','#136749','#a22d60']
function useLocal(name){
 const {user}=useAuth()
 const key='uh.studio.'+(user?.id??'guest')+'.'+name
 const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}}
 const [values,set]=useState(read)
 useEffect(()=>{set(read())},[key])
 return [values,v=>{set(v);try{localStorage.setItem(key,JSON.stringify(v))}catch{}}]
}
export function Poster({event,small=false}){
 const i=Math.max(0,categories.indexOf(event.category)), Icon=icons[i]
 return <div aria-hidden="true" className={'poster '+(small?'compact':'')} style={{'--tone':colors[i],'--angle':(i*29-32)+'deg'}}>
 <div className="poster-waves">{Array.from({length:12},(_,j)=><i key={j} style={{transform:'rotate('+(j*7)+'deg) scale('+(1-j*.047)+')'}}/>)}</div>
 <Icon size={small?26:48} strokeWidth={1.6}/>{!small&&<div><small>BAHRIA UNIVERSITY KARACHI</small><strong>{event.category}</strong></div>}</div>
}
export function PaletteSearch(){
 const {lang,theme,update}=usePrefs(), nav=useNavigate()
 const ref=useRef(null)
 const [q,setQ]=useState(''),[events,setEvents]=useState([]),[index,setIndex]=useState(0)
 function open(){
  if(ref.current.open||document.querySelector('[aria-modal=true]'))return
  setQ('');setIndex(0);ref.current.showModal()
  get('/events').then(d=>setEvents(d.events)).catch(()=>setEvents([]))
 }
 useEffect(()=>{
  const hot=e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open()}}
  document.addEventListener('keydown',hot);return()=>document.removeEventListener('keydown',hot)
 },[])
 const items=[['Browse events','/events',CalendarDays],['My tickets','/tickets',Ticket],['Campus map','/map',MapPin],['Profile & accessibility','/me',SlidersHorizontal],[theme==='dark'?'Light theme':'Dark theme','theme',theme==='dark'?Sun:Moon],
 ...events.map(e=>[e.title,'/events/'+e.id,CalendarDays,e.department]),...searchPlaces(q).map(p=>[p.name,'/map?to='+encodeURIComponent(p.id),MapPin,p.buildingName])].filter(([title,path,icon,sub])=>(title+' '+(sub||'')).toLowerCase().includes(q.toLowerCase())).slice(0,8)
 function choose(item){if(!item)return;ref.current.close();if(item[1]==='theme')update({theme:theme==='dark'?'light':'dark'});else nav(item[1])}
 return <><button className="quick-key" onClick={open} aria-label="Quick search, Control K"><Search size={18}/><kbd>Ctrl K</kbd></button>
 <dialog ref={ref} className="studio-dialog" aria-label="Quick search" onClick={e=>{if(e.target===ref.current)ref.current.close()}}>
 <div><div className="row-tools"><Search/><input autoFocus placeholder={lang==='ur'?'تلاش کریں':'Search events, rooms and tools'} aria-label="Search UniHub" value={q} onChange={e=>{setQ(e.target.value);setIndex(0)}} onKeyDown={e=>{
 if(e.key==='Enter')choose(items[index])
 if(items.length&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const n=(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;setIndex(n);ref.current.querySelectorAll('.result')[n]?.scrollIntoView({block:'nearest'})}
 }}/><button aria-label="Close search" className="icon-btn" onClick={()=>ref.current.close()}><X/></button></div>
 {items.map(([name,url,Icon,sub],i)=><button className={'result '+(i===index?'chosen':'')} key={url} onClick={()=>choose(items[i])}><Icon size={19}/><span>{name}{sub&&<small>{sub}</small>}</span></button>)}
 {!items.length&&<p role="status">No results. Try a department or room name.</p>}</div></dialog></>
}
export function SaveEvent({event}){
 const [saved,save]=useLocal('saved'),on=saved.includes(event.id)
 return <button className="chip" aria-pressed={on} onClick={()=>save(on?saved.filter(id=>id!==event.id):[...saved,event.id])}><Bookmark size={17} fill={on?'currentColor':'none'}/>{on?'Saved':'Save event'}</button>
}
export function Week({events,regs}){
 const [prefs,save]=useLocal('interests'),[saved]=useLocal('saved')
 const [draft,setDraft]=useState([]),[day,select]=useState(-1),ref=useRef(null)
 const days=Array.from({length:7},(_,i)=>new Date(Date.now()+86400000*i))
 const key=d=>dayKey(new Date(d).toISOString())
 const filtered=day===-2?events.filter(e=>saved.includes(e.id)):day===-1?events.filter(e=>!prefs.length||prefs.includes(e.category)):events.filter(e=>key(e.startAt)===key(days[day]))
 return <section className="week panel"><div className="section__head"><h2>This week</h2><button className="chip" onClick={()=>{setDraft(prefs);ref.current.showModal()}}><SlidersHorizontal size={16}/>{prefs.length?'Edit interests':'Choose interests'}</button></div>
 <div className="weekdays">{days.map((d,i)=>{
 const count=regs.filter(r=>r.status==='confirmed'&&key(r.event.startAt)===key(d)).length
 return <button key={i} aria-label={fmtDay(d.toISOString(),'en')+', '+count+' booked'} aria-pressed={day===i} onClick={()=>select(i)}>{d.toLocaleDateString('en-GB',{weekday:'short',timeZone:'Asia/Karachi'})}<strong>{key(d).slice(-2)}</strong>{count>0&&<i/>}</button>})}</div>
 <div className="row-tools"><button className="chip" aria-pressed={day===-1} onClick={()=>select(-1)}>For you</button><button className="chip" aria-pressed={day===-2} onClick={()=>select(-2)}>Saved</button></div>
 <div aria-live="polite">{filtered.slice(0,day===-1?3:filtered.length).map(e=><Link className="pick" key={e.id} to={'/events/'+e.id}><Poster event={e} small/><span><strong>{e.title}</strong><small>{fmtDay(e.startAt,'en')} · {fmtTime(e.startAt,'en')}</small></span></Link>)}
 {!filtered.length&&<p className="week-empty">{day===-2?'Save an event from its details page to see it here.':day===-1?'No upcoming matches. Try other interests.':'No campus events on this day.'}</p>}</div>
 <dialog className="studio-dialog" ref={ref} aria-label="Interests"><div><h2>What interests you?</h2><p>Choose the events you’d like to see first on this device.</p><div className="row-tools interests">{categories.map((c,i)=>{const Icon=icons[i],on=draft.includes(c);return <button key={c} className="chip" aria-pressed={on} onClick={()=>setDraft(on?draft.filter(x=>x!==c):[...draft,c])}><Icon size={18}/>{c}</button>})}</div>
 <div className="row-tools"><button className="btn btn--primary" onClick={()=>{save(draft);select(-1);ref.current.close()}}>{draft.length?'Update my picks':'Show all interests'}</button><button className="btn btn--ghost" onClick={()=>ref.current.close()}>Cancel</button></div></div></dialog>
 </section>
}
export function Capacity({events}){
 const rows=events.filter(e=>e.capacity>0).slice(0,4)
 if(!rows.length)return null
 return <section className="panel capacity"><h2>Seat availability</h2>{rows.map(e=>{
 const n=(e.stats?.confirmed||0)+(e.stats?.attended||0)
 return <div key={e.id}><div><strong>{e.title}</strong><span>{n} / {e.capacity} booked</span></div><div className="meter"><i style={{width:Math.min(100,n/e.capacity*100)+'%'}}/></div></div>
 })}</section>
}
