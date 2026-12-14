import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Gift, Sparkles, Users, CircleDot, Settings, ChevronRight, RefreshCw, ShieldCheck, Play, Search } from 'lucide-react';
import { supabase, isConfigured } from './config';
import { normalizePhone, rouletteCounts } from './logic';
import './style.css';

const DEMO = [
  {name:'Germán Piasco',prize:'Vino El Enemigo + 2 copas',provider:'El Enemigo',code:'EC-001'},
  {name:'Natalia Pellegrini',prize:'Cena de 5 pasos',provider:'Abrasados · Los Toneles',code:'EC-002'},
  {name:'Rodrigo Perez',prize:'Voucher de compra $100.000',provider:'Blow Max',code:'EC-003'},
];

function Header({status}) { return <header className="header"><div className="brand"><div style={{width:140,maxWidth:'30vw'}}><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZAAAABoAQAAAAD3cpuhAAAD/UlEQVR42u2YPW8cVRSGn7leMxMpZEZA4cLEIyoq5NKFYaegSEHBH6CjoKAIEoWLCI+VgnRQUNAg8hMo6BkTS3HpH4BgFgtiJITuWlvMOLP7UtzZj2zGzl0ECKHc6s7dPfOer3vOeyYQqy7Dc5F/SaQOcgY9T5FAgAxrdY/Y+qOcw/h9OPeEkaSiL4tU9OWzAoHWG8Zhw/hl66vYxSaM3oO1j70Vs/vSYdWXSi/FkHQoKZxsSdW+j4gBvgdFwQfwwn1fxWKp6euB23mhjBNoMt4A9jxRWsOrfWngiVJlcAq9AmJPlKGkTyVvlxmXWhEEFnqeKA8kbUn6TJr0/VCOQAA7EJR+KC4s0qlnYAy4sMDENzCa9KVKcp576IUyASqAENj0uy8ZBADkTrlnizSABReUxMuWSi403ss4O1YrfQG+iTITsUBx1V/S2a6GcYbBuKycrYNE6RmB4SDhMIL6jBGDiPtwnDE6xlA69y4u61LNWVldAO6gOME2HZU/tpDSfEL8A2EFQwuEFcDXezwqMV3haJ14A4Bfw1k80owowVC0ub+4nrgD69PNJNuE690taTNdeDg2SwqYJT86jRzK+ROedKrWYJ46HqbzzXBqZJ20eZummK78bQ3uyomNsy5bZlpudGR22BmXgl4OEN8mnLoutK1i/IghAbKlxEsvSbdzSC7p+65p7HT8Ul5CFYLFh52Zc0xR8s3V7GKTCGgezyF6VAbDzx1xmWb2MIGbvwF1xCAN7C12T7pQ7DzWVBC/Njv/KOHVtztEMoLsFibn3YgUiHptrBKylI0NUCA1+6tVmJv/M9ZXrF76/pO25KvK/SWUarnU/T0ozeJLzby7tuunO82FHeTc56tqkOcVb43TX3idUTnIg3Fysthep9eiQoQ5gA1zoAzKP/QhEBePAtulWNqDPIKC7N68GFwHyrxVLF1qSSoIqKDgdx4DbItXgs+hoETAAruY1vbbUNQoZa2cuOqZvsi3jPPEXc+nS18SQR7Cl6SuOI+C8ka+zVphHfsyCGgWHVpCGaGK6sS9A0pF82rtmsViQTUZZBVB1ZZmImHZAzby1pblbhElmLTOeYeEa/m9Oof0pYMvgGsZJOegZt9RMVXTzTPHhKYvWcnxuFOvomRKiPLW06VXWs5ozxA48svkKe9ZJjNXkN6WvOthS7E9SO+uI+8cd9CMS1AGbkyYUWwPlBjYBU0pts/I42adWXw8UNpZp8mcn31Q2lnH+pJfJIVSs7XSxMcdMJYj5wG/ubKUdHcSu9nPDyXJ4M2LbTgrfFGaWLJIuus972MmjNcnq8z7fJcyUs7Rtv/njrrNeflX/jBnrfEddx0KmAl1XK0k8vxj1z8p8idso8st+4uSmwAAAABJRU5ErkJggg==" alt="Entre Cielos Wine & Wellness Hotel" style={{width:'100%',maxWidth:320,height:'auto',display:'block',margin:'0 auto',borderRadius:4}}/></div><div><span className="eyebrow">ENTRE CIELOS · 2026</span><strong>Entre Cielos</strong></div></div><span className="pill">{status}</span></header>; }
function Info({children}) { return <div className="notice">{children}</div>; }

function App(){
  const [person,setPerson]=useState(null);
  const [name,setName]=useState(''); const [phone,setPhone]=useState('');
  const [state,setState]=useState({stage:'simulation',registration_open:true});
  const [prizes,setPrizes]=useState([]); const [mine,setMine]=useState([]);
  const [completed,setCompleted]=useState(null);
  const [preview,setPreview]=useState(null); const [scratch,setScratch]=useState(false); const [error,setError]=useState('');
  const playLock=useRef(false);
  const [loading,setLoading]=useState(false); const [view,setView]=useState(location.pathname.startsWith('/admin')?'admin':'play');
  const [adminSession,setAdminSession]=useState(null);
  useEffect(()=>{if(view!=='admin'||!supabase)return;let active=true;async function check(session){if(!session){if(active)setAdminSession(null);return;}const {data,error}=await supabase.rpc('admin_verify',{p_pin:''});if(active){setAdminSession(!error&&data?session:null);if(error||!data)setError('Cuenta no autorizada o migración pendiente');}}supabase.auth.getSession().then(({data})=>check(data.session));const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>check(session),0)});return()=>{active=false;subscription.unsubscribe()};},[view]);
  const [people,setPeople]=useState([]); const [results,setResults]=useState([]);
  const [prizeForm,setPrizeForm]=useState({name:'',provider:'',quantity:1,image_url:''}); const [search,setSearch]=useState('');
  const demoMode=!isConfigured;
  const playerKey='entre-estrellas-phone-v3';
  const stageLabel={simulation:'Simulacro',round1:'Primera ronda',round2:'Segunda ronda',finished:'Sorteo finalizado'}[state.stage]||state.stage;

  async function load(){
    if (!supabase) return;
    const [s,p] = await Promise.all([supabase.from('event_state').select('stage,registration_open').eq('id',1).single(), supabase.from('prize_units').select('id,code,name,provider,image_url,status').order('code')]);
    if (s.data) setState(s.data); if(p.data) setPrizes(p.data);
  }
  async function loadMine(mobile){ if(!supabase||!mobile)return; const {data}=await supabase.rpc('get_my_awards',{p_phone:mobile});setMine(data||[]); }
  async function loadAdmin(){ if(!supabase||!adminSession)return;
    const [a,b]=await Promise.all([supabase.rpc('admin_people',{p_pin:''}),supabase.rpc('admin_results',{p_pin:''})]);
    if(a.error||b.error){setError(a.error?.message||b.error?.message);return;}
    setPeople(a.data||[]);setResults(b.data||[]);
  }
  useEffect(()=>{if(!supabase)return;
    const remembered=localStorage.getItem(playerKey);if(remembered&&view==='play'){setPhone(remembered);supabase.rpc('register_player',{p_name:'Usuario existente',p_phone:remembered}).then(({data})=>{if(data)setPerson(data)});loadMine(remembered);}
    load();const channel=supabase.channel('entre-estrellas-updates').on('postgres_changes',{event:'*',schema:'public',table:'event_state'},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'prize_units'},()=>load()).subscribe();
    const interval=setInterval(()=>{load();const mobile=localStorage.getItem(playerKey);if(mobile)loadMine(mobile);},6000);
    return()=>{clearInterval(interval);supabase.removeChannel(channel)};
  },[]);
  useEffect(()=>{if(adminSession){loadAdmin();const timer=setInterval(loadAdmin,3000);return()=>clearInterval(timer)}},[adminSession,state.stage,prizes.length]);
  const first=mine.find(x=>x.round_num===1), second=mine.find(x=>x.round_num===2);
  async function register(e){e.preventDefault();setError('');
    const normalized=normalizePhone(phone);if(name.trim().split(/\s+/).length<2||!normalized){setError('Ingresá nombre completo y un celular argentino válido.');return;}
    if(demoMode){setPerson({name,phone:normalized});return;}
    setLoading(true);const {data,error}=await supabase.rpc('register_player',{p_name:name.trim(),p_phone:normalized});setLoading(false);
    if(error){setError(error.message);return;}
    setPerson(data);localStorage.setItem(playerKey,normalized);setPhone(normalized);await loadMine(normalized);
  }
  async function play(){ if(playLock.current||loading||!person||preview)return;playLock.current=true;setLoading(true);setError('');
    if(demoMode){setPreview({name:DEMO[Math.floor(Math.random()*DEMO.length)].prize,code:'TEST-001',provider:'Premio de prueba',simulation:true});setScratch(false);setLoading(false);playLock.current=false;return;}
    const {data,error}=await supabase.rpc('play_round',{p_phone:person.phone});setLoading(false);playLock.current=false;
    if(error){setError(error.message);return;}
    setPreview(data);setScratch(false);await loadMine(person.phone);await load();
  }
  async function action(method,args={}){setError('');setLoading(true);const {error}=await supabase.rpc(method,{p_pin:'',...args});setLoading(false);if(error)setError(error.message);else{await load();await loadAdmin();}}
  async function login(e){e.preventDefault();setError('');if(!supabase)return;const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/admin'}});if(error)setError(error.message);}
  async function addPrize(e){e.preventDefault();await action('admin_add_prize', {p_name:prizeForm.name,p_provider:prizeForm.provider,p_quantity:Number(prizeForm.quantity),p_image_url:prizeForm.image_url||null});setPrizeForm({name:'',provider:'',quantity:1,image_url:''});}
  const eligible=results.filter(r=>r.round_num===1).length;
  const assigned=prizes.filter(p=>p.status==='assigned').length;
  const available=prizes.filter(p=>p.status==='available').length;
  const counts=rouletteCounts(eligible,available);
  return <><Header status={stageLabel}/><main className="page">
  {demoMode&&<Info>Vista demostrativa: conectá Supabase y ejecutá el SQL de instalación para activar el sorteo real.</Info>}
  {error&&<div className="error" role="alert">{error}</div>}
  {view==='play'?<section className="panel game">
    {person&&(completed?.stage===state.stage||localStorage.getItem('entre-estrellas-completed-v3-'+person.phone+'-'+state.stage)==='1'||(state.stage==='round1'&&first&&!preview)||(state.stage==='round2'&&second&&!preview))?<ChristmasCard/>:preview?<Reveal award={preview} revealed={scratch} onReveal={()=>setScratch(true)} onContinue={()=>{setCompleted({stage:state.stage});if(state.stage==='simulation')localStorage.setItem('entre-estrellas-completed-v3-'+person.phone+'-'+state.stage,'1');setPreview(null);setScratch(false)}}/>:!person?<><div className="heroicon"><Gift size={45}/></div><h1>Bienvenido a Entre Cielos</h1><p className="muted">Registrate para descubrir tu premio.</p><form onSubmit={register} className="stack"><label>Nombre y apellido<input value={name} onChange={e=>setName(e.target.value)} placeholder="Ej. Germán Piasco" required/></label><label>Celular<input inputMode="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Ej. 2615550123" required/></label><button className="primary" disabled={loading}>Ingresar <ChevronRight size={18}/></button></form></>:
    <><span className="eyebrow">BIENVENIDO/A</span><h1>{person.name}</h1>
    {state.stage==='simulation'||state.stage==='round1'?<>
      {state.stage==='simulation'&&<Info>Estás en el simulacro. Los premios de prueba no afectan los reales.</Info>}
      {state.stage==='round1'&&first?<Award award={first}/>:<><h2>Elegí una caja de regalo</h2><div className="boxes">{[0,1,2,3,4].map(n=><button key={n} className={'giftbox b'+n} onClick={play} disabled={loading}><span className="giftArt"><i/><b/><em/></span><small>Regalo {n+1}</small></button>)}</div></>}
    </>:state.stage==='round2'?<>
      {first?<>{second?<Award award={second}/>:<><h2>¡La ruleta está lista!</h2><p>Ya ganaste tu primer premio. Tenés un intento para conseguir otro.</p><Wheel n={Math.max(1,eligible-results.filter(r=>r.round_num===2).length)}/><button disabled={loading} className="primary" onClick={play}>Girar ruleta <CircleDot size={18}/></button></>}{first&&<Award award={first} compact/>}</>:<Info>No estás habilitado para la ronda 2 porque no participaste en la primera ronda.</Info>}
    </>:<Info>El sorteo finalizó. ¡Gracias por participar!</Info>}

    </>}
  </section>:<section className="panel admin">{!adminSession?<><h1>Administración</h1><p className="muted">Acceso restringido al organizador.</p><form onSubmit={login} className="stack"><button className="primary">Ingresar con Google <ShieldCheck size={18}/></button></form></>:<>
    <h1>Panel de administración</h1><button className="ghost" onClick={()=>supabase.auth.signOut()}>Cerrar sesión</button><div className="stats"><Stat n={people.length} t="Registrados"/><Stat n={prizes.length} t="Premios totales"/><Stat n={assigned} t="Asignados"/><Stat n={available} t="Disponibles"/></div>
    <div className="controls"><h2>Control de las rondas</h2><p>Etapa actual: <b>{stageLabel}</b></p>
      {state.stage==='simulation'&&<><Info>Modo simulacro activo. Los resultados de prueba no afectan los premios reales.</Info><label className="check"><input type="checkbox" checked={state.registration_open} onChange={()=>action('admin_toggle_registration',{p_open:!state.registration_open})}/> Registro abierto</label><button className="primary" disabled={loading||people.length===0||prizes.length<people.length} onClick={()=>{if(confirm('¿Iniciar ronda 1 y finalizar el simulacro?'))action('admin_start_round1')}}>Iniciar ronda 1 <Play size={17}/></button></>}
      {state.stage==='round1'&&<><p>Personas con Premio 1: <b>{eligible} / {people.length}</b></p><button className="primary" disabled={loading||!eligible||!available} onClick={()=>{if(confirm(`¿Cerrar la primera ronda y habilitar la ruleta para ${eligible} colaboradores? Los demás no podrán jugar.`))action('admin_start_round2')}}>Iniciar ronda 2 <CircleDot size={18}/></button>{eligible<people.length&&<Info>{people.length-eligible} personas registradas todavía no participaron. Si avanzás, quedarán fuera de la ruleta.</Info>}</>}
      {state.stage==='round2'&&<><p>Ruleta: {counts.awards} premios, {counts.blanks} casillas «Seguí participando» (la composición inicial se fija al activar la ronda).</p><button className="primary" disabled={loading} onClick={()=>{if(confirm('¿Finalizar el sorteo?'))action('admin_finish')}}>Finalizar sorteo</button></>}
    </div>
    <div className="controls"><h2>Premios</h2>{state.stage==='simulation'&&<form className="formGrid" onSubmit={addPrize}><input placeholder="Premio" value={prizeForm.name} required onChange={e=>setPrizeForm(p=>({...p,name:e.target.value}))}/><input placeholder="Proveedor" value={prizeForm.provider} onChange={e=>setPrizeForm(p=>({...p,provider:e.target.value}))}/><input type="number" min="1" max="300" value={prizeForm.quantity} onChange={e=>setPrizeForm(p=>({...p,quantity:e.target.value}))}/><input placeholder="URL imagen (opcional)" value={prizeForm.image_url} onChange={e=>setPrizeForm(p=>({...p,image_url:e.target.value}))}/><button className="primary" disabled={loading}>Agregar premio</button></form>}
      <div className="prizelist">{prizes.map(p=><div className="prizerow" key={p.code}><span><b>{p.code}</b> · {p.name}</span><small>{p.status==='assigned'?'Asignado':'Disponible'}</small></div>)}</div>
    </div>
    <div className="controls"><h2>Colaboradores y premios</h2><input placeholder="Buscar nombre o premio..." value={search} onChange={e=>setSearch(e.target.value)}/><div className="tableWrap"><table><thead><tr><th>Colaborador</th><th>{state.stage==='simulation'?'Premio de simulacro':'Premio 1'}</th><th>Premio 2</th></tr></thead><tbody>{people.filter(p=>p.name.toLowerCase().includes(search.toLowerCase())||results.some(r=>r.phone===p.phone&&(r.name||'').toLowerCase().includes(search.toLowerCase()))).map(p=>{const a=results.find(r=>r.phone===p.phone&&r.round_num===1),b=results.find(r=>r.phone===p.phone&&r.round_num===2);return <tr key={p.phone}><td><b>{p.name}</b><small>{p.phone}</small></td><td>{a?<>{a.name}<small>{a.code}</small></>:'No participó'}</td><td>{b?<>{b.blank?'Seguí participando':b.name}<small>{b.code||''}</small></>:a?'Sin girar aún':'No habilitado'}</td></tr>})}</tbody></table></div><button className="ghost" onClick={()=>exportCsv(people,results)}>Descargar CSV (abre en Excel)</button></div>
  </>}</section>}
  </main><footer>Entre Cielos · Fiesta de fin de año 2026</footer></>;
}
function ChristmasCard(){return <article className="christmasCard"><div className="holidayDecor" aria-hidden="true">✦ ❄ ✦ ❄ ✦</div><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZAAAABoAQAAAAD3cpuhAAAD/UlEQVR42u2YPW8cVRSGn7leMxMpZEZA4cLEIyoq5NKFYaegSEHBH6CjoKAIEoWLCI+VgnRQUNAg8hMo6BkTS3HpH4BgFgtiJITuWlvMOLP7UtzZj2zGzl0ECKHc6s7dPfOer3vOeyYQqy7Dc5F/SaQOcgY9T5FAgAxrdY/Y+qOcw/h9OPeEkaSiL4tU9OWzAoHWG8Zhw/hl66vYxSaM3oO1j70Vs/vSYdWXSi/FkHQoKZxsSdW+j4gBvgdFwQfwwn1fxWKp6euB23mhjBNoMt4A9jxRWsOrfWngiVJlcAq9AmJPlKGkTyVvlxmXWhEEFnqeKA8kbUn6TJr0/VCOQAA7EJR+KC4s0qlnYAy4sMDENzCa9KVKcp576IUyASqAENj0uy8ZBADkTrlnizSABReUxMuWSi403ss4O1YrfQG+iTITsUBx1V/S2a6GcYbBuKycrYNE6RmB4SDhMIL6jBGDiPtwnDE6xlA69y4u61LNWVldAO6gOME2HZU/tpDSfEL8A2EFQwuEFcDXezwqMV3haJ14A4Bfw1k80owowVC0ub+4nrgD69PNJNuE690taTNdeDg2SwqYJT86jRzK+ROedKrWYJ46HqbzzXBqZJ20eZummK78bQ3uyomNsy5bZlpudGR22BmXgl4OEN8mnLoutK1i/IghAbKlxEsvSbdzSC7p+65p7HT8Ul5CFYLFh52Zc0xR8s3V7GKTCGgezyF6VAbDzx1xmWb2MIGbvwF1xCAN7C12T7pQ7DzWVBC/Njv/KOHVtztEMoLsFibn3YgUiHptrBKylI0NUCA1+6tVmJv/M9ZXrF76/pO25KvK/SWUarnU/T0ozeJLzby7tuunO82FHeTc56tqkOcVb43TX3idUTnIg3Fysthep9eiQoQ5gA1zoAzKP/QhEBePAtulWNqDPIKC7N68GFwHyrxVLF1qSSoIqKDgdx4DbItXgs+hoETAAruY1vbbUNQoZa2cuOqZvsi3jPPEXc+nS18SQR7Cl6SuOI+C8ka+zVphHfsyCGgWHVpCGaGK6sS9A0pF82rtmsViQTUZZBVB1ZZmImHZAzby1pblbhElmLTOeYeEa/m9Oof0pYMvgGsZJOegZt9RMVXTzTPHhKYvWcnxuFOvomRKiPLW06VXWs5ozxA48svkKe9ZJjNXkN6WvOthS7E9SO+uI+8cd9CMS1AGbkyYUWwPlBjYBU0pts/I42adWXw8UNpZp8mcn31Q2lnH+pJfJIVSs7XSxMcdMJYj5wG/ubKUdHcSu9nPDyXJ4M2LbTgrfFGaWLJIuus972MmjNcnq8z7fJcyUs7Rtv/njrrNeflX/jBnrfEddx0KmAl1XK0k8vxj1z8p8idso8st+4uSmwAAAABJRU5ErkJggg==" alt="Entre Cielos Wine & Wellness Hotel" style={{width:'100%',maxWidth:320,height:'auto',display:'block',margin:'0 auto',borderRadius:4}}/><h1>¡Felices fiestas!</h1><p>Esperamos que disfrutes mucho de tu premio. Te invitamos a retirarlo en Administración, donde estará esperándote.</p><div className="holidayReminder"><Gift size={32}/><strong>¡No olvides retirar también tu caja navideña!</strong></div><p>Gracias por tu compromiso, dedicación y por formar parte de Entre Cielos durante este año.</p><p className="holidaySignature">Con nuestros mejores deseos,<br/>Equipo Entre Cielos.</p><div className="holidayDecor" aria-hidden="true">✦ ❄ ✦</div></article>}
function Reveal({award,revealed,onReveal,onContinue}){
 const canvas=useRef(null), last=useRef(null), cells=useRef(new Set());
 useEffect(()=>{if(revealed||!canvas.current)return;const c=canvas.current,x=c.getContext('2d');const rect=c.getBoundingClientRect();c.width=Math.max(1,Math.round(rect.width));c.height=Math.max(1,Math.round(rect.height));cells.current.clear();last.current=null;const g=x.createLinearGradient(0,0,c.width,c.height);g.addColorStop(0,'#9b783d');g.addColorStop(.5,'#f8e4ae');g.addColorStop(1,'#b28a49');x.fillStyle=g;x.fillRect(0,0,c.width,c.height);x.fillStyle='#302619';x.font='bold 20px sans-serif';x.textAlign='center';x.fillText('RASPA TU REGALO',c.width/2,c.height/2);},[revealed]);
 function move(e){if(!last.current)return;const c=canvas.current,r=c.getBoundingClientRect(),p={x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};const x=c.getContext('2d');x.globalCompositeOperation='destination-out';x.lineWidth=38;x.lineCap='round';x.beginPath();x.moveTo(last.current.x,last.current.y);x.lineTo(p.x,p.y);x.stroke();last.current=p;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=Math.floor(p.x/c.width*16)+i,b=Math.floor(p.y/c.height*9)+j;if(a>=0&&a<16&&b>=0&&b<9)cells.current.add(a+','+b)}if(cells.current.size>85)onReveal();}
 return <div className="revealPage"><Sparkles size={42}/><h1>{revealed?(award.blank?'Seguí participando':'¡Felicitaciones!'):'Tu regalo te espera'}</h1><div className="scratchArea"><Award award={award}/>{!revealed&&<canvas ref={canvas} width={320} height={180} aria-label="Tarjeta para raspar" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);const c=e.currentTarget,r=c.getBoundingClientRect();last.current={x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};move(e)}} onPointerMove={move} onPointerUp={()=>last.current=null} onPointerCancel={()=>last.current=null} onLostPointerCapture={()=>last.current=null}/>}</div>{!revealed?<><p>Deslizá el dedo sobre la tarjeta</p><button className="ghost" onClick={onReveal}>Revelar sin raspar</button></>:<><p>{award.simulation?'Premio de simulacro':'Tu resultado quedó guardado'}</p><button className="primary" onClick={onContinue}>Continuar</button></>}</div>
}
function Award({award,compact=false}){
 const name=award.name||'',provider=award.provider||'';
 const photos=[[/zuccardi|piedra infinita/i,'photo-1517248135467-4c7edcad34c4'],[/vigil|enemigo|vino/i,'photo-1510812431401-41d2bd2722f3'],[/bombones/i,'photo-1549007994-cb92caebd54b'],[/pádel|padel/i,'photo-1622279457486-62dcc4a431d6'],[/tenis/i,'photo-1595435934249-5df7ed86e1c0'],[/hab|noche/i,'photo-1611892440504-42a792e24d32'],[/video/i,'photo-1485846234645-a62644f84728'],[/nafta/i,'photo-1545459720-aac8509eb02c']];
 const photo=photos.find(t=>t[0].test(provider+' '+name))?.[1];
 const src=award.image_url||(photo?'https://images.unsplash.com/'+photo+'?auto=format&fit=crop&w=1000&q=85':'');
 return <article className={'award premiumAward luxuryVoucher '+(compact?'compact':'')+(award.blank?' blankVoucher':'')}>
 {!award.blank&&src&&<div className="voucherPhoto"><img src={src} alt="" onError={e=>{e.currentTarget.style.display='none'}}/></div>}
 <div className="voucherContent"><div className="voucherBrand"><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZAAAABoAQAAAAD3cpuhAAAD/UlEQVR42u2YPW8cVRSGn7leMxMpZEZA4cLEIyoq5NKFYaegSEHBH6CjoKAIEoWLCI+VgnRQUNAg8hMo6BkTS3HpH4BgFgtiJITuWlvMOLP7UtzZj2zGzl0ECKHc6s7dPfOer3vOeyYQqy7Dc5F/SaQOcgY9T5FAgAxrdY/Y+qOcw/h9OPeEkaSiL4tU9OWzAoHWG8Zhw/hl66vYxSaM3oO1j70Vs/vSYdWXSi/FkHQoKZxsSdW+j4gBvgdFwQfwwn1fxWKp6euB23mhjBNoMt4A9jxRWsOrfWngiVJlcAq9AmJPlKGkTyVvlxmXWhEEFnqeKA8kbUn6TJr0/VCOQAA7EJR+KC4s0qlnYAy4sMDENzCa9KVKcp576IUyASqAENj0uy8ZBADkTrlnizSABReUxMuWSi403ss4O1YrfQG+iTITsUBx1V/S2a6GcYbBuKycrYNE6RmB4SDhMIL6jBGDiPtwnDE6xlA69y4u61LNWVldAO6gOME2HZU/tpDSfEL8A2EFQwuEFcDXezwqMV3haJ14A4Bfw1k80owowVC0ub+4nrgD69PNJNuE690taTNdeDg2SwqYJT86jRzK+ROedKrWYJ46HqbzzXBqZJ20eZummK78bQ3uyomNsy5bZlpudGR22BmXgl4OEN8mnLoutK1i/IghAbKlxEsvSbdzSC7p+65p7HT8Ul5CFYLFh52Zc0xR8s3V7GKTCGgezyF6VAbDzx1xmWb2MIGbvwF1xCAN7C12T7pQ7DzWVBC/Njv/KOHVtztEMoLsFibn3YgUiHptrBKylI0NUCA1+6tVmJv/M9ZXrF76/pO25KvK/SWUarnU/T0ozeJLzby7tuunO82FHeTc56tqkOcVb43TX3idUTnIg3Fysthep9eiQoQ5gA1zoAzKP/QhEBePAtulWNqDPIKC7N68GFwHyrxVLF1qSSoIqKDgdx4DbItXgs+hoETAAruY1vbbUNQoZa2cuOqZvsi3jPPEXc+nS18SQR7Cl6SuOI+C8ka+zVphHfsyCGgWHVpCGaGK6sS9A0pF82rtmsViQTUZZBVB1ZZmImHZAzby1pblbhElmLTOeYeEa/m9Oof0pYMvgGsZJOegZt9RMVXTzTPHhKYvWcnxuFOvomRKiPLW06VXWs5ozxA48svkKe9ZJjNXkN6WvOthS7E9SO+uI+8cd9CMS1AGbkyYUWwPlBjYBU0pts/I42adWXw8UNpZp8mcn31Q2lnH+pJfJIVSs7XSxMcdMJYj5wG/ubKUdHcSu9nPDyXJ4M2LbTgrfFGaWLJIuus972MmjNcnq8z7fJcyUs7Rtv/njrrNeflX/jBnrfEddx0KmAl1XK0k8vxj1z8p8idso8st+4uSmwAAAABJRU5ErkJggg==" alt="Entre Cielos Wine & Wellness Hotel"/></div>
 <div className="voucherYear">✦ CELEBRACIÓN 2026 ✦</div>
 {award.simulation&&<div className="voucherSimulation">SIMULACRO</div>}
 <div className="awardEyebrow">UN REGALO ESPECIAL PARA VOS</div><h2>{award.blank?'Seguí participando':name}</h2>
 {!award.blank&&provider&&<div className="awardSponsor"><div className="awardEyebrow">PREMIO OTORGADO POR</div><strong>{provider}</strong><p>Gracias por acompañarnos en nuestra celebración de fin de año.</p></div>}
 {award.code&&<div className="awardCode">CÓDIGO DE RETIRO<strong>{award.code}</strong></div>}
 {award.simulation&&<p className="awardTest">Simulacro · Sin validez para retiro</p>}</div></article>
}
function PrizeLandscape({scene,accent,dark}){
 return <svg viewBox="0 0 440 210" role="img" aria-label="Ilustración temática del premio" preserveAspectRatio="xMidYMid slice"><rect width="440" height="210" fill={dark}/><circle cx="335" cy="48" r="30" fill={accent} opacity=".85"/>
 {scene==='vineyard'?<><path d="M0 115L85 45 130 80 210 18 300 99 350 65 440 120V210H0Z" fill={accent} opacity=".65"/><path d="M0 135L105 92 190 130 290 85 440 135V210H0Z" fill={dark}/>{Array.from({length:12},(_,i)=><path key={i} d={'M'+(210+i*5)+' 123 L'+(i*55-80)+' 210'} stroke={accent} strokeWidth="3" opacity=".7"/>)}<path d="M135 112L220 75 305 112V143H135Z" fill={accent}/><path d="M155 115H285V143H155Z" fill={dark}/></>:scene==='court'?<><path d="M65 55H375L430 195H10Z" fill="none" stroke={accent} strokeWidth="3"/><path d="M220 55V195M40 125H400" stroke={accent} strokeWidth="3"/><ellipse cx="280" cy="95" rx="30" ry="42" fill="none" stroke={accent} strokeWidth="5" transform="rotate(35 280 95)"/><path d="M260 125L230 170" stroke={accent} strokeWidth="8"/></>:scene==='chocolate'?<>{Array.from({length:8},(_,i)=><rect key={i} x={95+(i%4)*65} y={45+Math.floor(i/4)*65} width="55" height="55" rx="9" fill={accent} opacity={.55+(i%3)*.15}/>)}</>:scene==='road'?<><path d="M0 135L110 70 210 125 330 65 440 135V210H0Z" fill={accent} opacity=".5"/><path d="M210 115H240L390 210H45Z" fill={dark}/><path d="M225 125L220 210" stroke={accent} strokeWidth="4" strokeDasharray="12 10"/></>:scene==='film'?<><rect x="105" y="65" width="230" height="115" rx="5" fill="none" stroke={accent} strokeWidth="4"/><path d="M105 65L320 25 330 55 110 95Z" fill={accent}/><path d="M195 105L250 135 195 165Z" fill={accent}/></>:<><path d="M45 160V85L220 30 395 85V160Z" fill={accent} opacity=".7"/><rect x="85" y="90" width="270" height="70" fill={dark}/>{[110,180,250,320].map(x=><rect key={x} x={x} y="105" width="25" height="40" fill={accent}/>)}<path d="M0 175H440" stroke={accent} strokeWidth="3"/></>}</svg>
}
function Wheel({n}){const colors=['#a88b57','#1c4835','#deb975','#376e51','#f6e5b7','#25533c'];return <div className="wheel" style={{background:`conic-gradient(${Array.from({length:Math.max(2,Math.min(25,n))},(_,i)=>`${colors[i%colors.length]} ${i/Math.max(2,Math.min(25,n))*100}% ${(i+1)/Math.max(2,Math.min(25,n))*100}%`).join(',')})`}}><div className="wheelCenter">ENTRE<br/>CIELOS</div></div>}
function Stat({n,t}){return <div className="stat"><small>{t}</small><strong>{n}</strong></div>}
function exportCsv(people,results){const cols=['Colaborador','Celular','Premio 1','Código 1','Premio 2','Código 2'];const cells=people.map(p=>{const a=results.find(r=>r.phone===p.phone&&r.round_num===1),b=results.find(r=>r.phone===p.phone&&r.round_num===2);return[p.name,p.phone,a?.name||'',a?.code||'',b?.name||(b?.blank?'Seguí participando':''),b?.code||'']});const csv='\uFEFF'+[cols,...cells].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='entre-cielos-resultados.csv';a.click();URL.revokeObjectURL(a.href)}
createRoot(document.getElementById('root')).render(<App/>);
