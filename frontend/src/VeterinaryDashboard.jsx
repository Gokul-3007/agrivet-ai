import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import {
  Bell, ChevronRight, ClipboardCheck, FileHeart, LayoutDashboard,
  LogOut, MapPin, Menu, Newspaper, Search, Settings, Siren, Stethoscope, Users,
  CalendarDays, BarChart3, CircleHelp, X, HeartPulse, Building2, Plus,
  CheckCircle2, AlertTriangle
} from 'lucide-react';
import { io } from 'socket.io-client';
import { getSocketUrl, veterinaryGet, veterinaryRequest } from './services';
import './VeterinaryDashboard.css';

const navItems = [
  ['Dashboard', 'dashboard', LayoutDashboard],
  ['Consultation Management', 'consultations', ClipboardCheck],
  ['Farmer Management', 'farmers', Users],
  ['Livestock Health Records', 'livestock', FileHeart],
  ['Disease Outbreak Map', 'outbreaks', MapPin],
  ['Veterinary Network', 'network', Building2],
  ['Veterinary Analytics', 'analytics', BarChart3],
  ['Veterinary News', 'news', Newspaper],
  ['Smart Field Visit Planning', 'field-visits', CalendarDays],
  ['Early Disease Warning System', 'warnings', Siren],
  ['Notifications', 'notifications', Bell],
  ['Settings', 'settings', Settings],
  ['Support', 'support', CircleHelp]
];

function VetShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [unread,setUnread]=useState(0);
  const navigate = useNavigate();
  useEffect(()=>{
    let active=true;
    const loadUnread=()=>veterinaryGet('/notifications?read=false&limit=1').then(payload=>{if(active)setUnread(payload.unread||0)}).catch(()=>{});
    loadUnread();
    const socket=io(getSocketUrl(),{auth:{token:localStorage.getItem('agrivet-token')}});
    const refresh=()=>{loadUnread();window.dispatchEvent(new Event('agrivet-veterinary-update'))};
    ['consultation:new','consultation:update','disease-report:new','outbreak:verified','field-visit:update','warning:published'].forEach(event=>socket.on(event,refresh));
    return()=>{active=false;socket.removeAllListeners();socket.disconnect()};
  },[]);
  return (
    <div className="vet-shell">
      <header className="vet-topbar">
        <button className="vet-mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20}/></button>
        <button className="vet-brand" onClick={() => navigate('/vet-dashboard/dashboard')}>
          <span><Stethoscope size={19}/></span><b>AgriVet AI</b><small>Veterinary</small>
        </button>
        <div className="vet-search"><Search size={15}/><input aria-label="Search veterinary dashboard" placeholder="Search farmers, animals, consultations..."/></div>
        <button className="vet-icon-button" aria-label="Notifications" onClick={()=>navigate('/vet-dashboard/notifications')}><Bell size={18}/>{unread>0&&<i>{unread>99?'99+':unread}</i>}</button>
        <div className="vet-profile"><span>VS</span><div><b>Dr. Vet Specialist</b><small>Veterinarian</small></div></div>
      </header>
      {menuOpen && <button className="vet-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)}/>}
      <aside className={`vet-sidebar ${menuOpen ? 'open' : ''}`}>
        <button className="vet-sidebar-close" onClick={() => setMenuOpen(false)}><X size={18}/></button>
        <div className="vet-sidebar-label">VETERINARY WORKSPACE</div>
        <nav>
          {navItems.map(([label, path, Icon]) => (
            <NavLink key={path} to={`/vet-dashboard/${path}`} onClick={() => setMenuOpen(false)}><Icon size={17}/><span>{label}</span></NavLink>
          ))}
        </nav>
        <button className="vet-logout" onClick={() => navigate('/')}><LogOut size={17}/><span>Return to Farmer Dashboard</span></button>
      </aside>
      <main className="vet-workspace">
        <Routes>
          <Route index element={<Navigate to="/vet-dashboard/dashboard" replace/>}/>
          <Route path="dashboard" element={<VetDashboard/>}/>
          <Route path="consultations" element={<ConsultationsPage/>}/>
          <Route path="farmers" element={<FeaturePage title="Farmer Management" subtitle="Search and manage farmers connected to your veterinary practice." kind="farmers"/>}/>
          <Route path="livestock" element={<FeaturePage title="Livestock Health Records" subtitle="Review clinical records and medical history." kind="health"/>}/>
          <Route path="outbreaks" element={<FeaturePage title="Disease Outbreak Map" subtitle="Geographic overview of reported and verified outbreaks." kind="map"/>}/>
          <Route path="network" element={<FeaturePage title="Veterinary Network" subtitle="Clinics, specialists and service coverage." kind="network"/>}/>
          <Route path="analytics" element={<FeaturePage title="Veterinary Analytics" subtitle="Consultation and livestock health trends." kind="analytics"/>}/>
          <Route path="news" element={<FeaturePage title="Veterinary News" subtitle="Regional livestock health and veterinary updates." kind="news"/>}/>
          <Route path="field-visits" element={<FeaturePage title="Smart Field Visit Planning" subtitle="Plan efficient visits using location and priority." kind="visits"/>}/>
          <Route path="warnings" element={<FeaturePage title="Early Disease Warning System" subtitle="Monitor emerging risk signals and outbreak thresholds." kind="warnings"/>}/>
          <Route path="notifications" element={<FeaturePage title="Notifications" subtitle="Manage consultation, outbreak and alert notifications." kind="notifications"/>}/>
          <Route path="settings" element={<FeaturePage title="Settings" subtitle="Profile, practice and alert preferences." kind="settings"/>}/>
          <Route path="support" element={<FeaturePage title="Support" subtitle="Get help or report an issue." kind="support"/>}/>
          <Route path="*" element={<Navigate to="/vet-dashboard/dashboard" replace/>}/>
        </Routes>
      </main>
    </div>
  );
}

function PageHeader({ title, subtitle, action }) {
  return <div className="vet-page-header"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>;
}

function Metric({ label, value, detail, tone='maroon', icon: Icon }) {
  return <article className="vet-metric"><div className={`vet-metric-icon ${tone}`}>{Icon && <Icon size={20}/>}</div><div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></article>;
}

function VetDashboard() {
  const navigate = useNavigate();
  const [dashboard,setDashboard]=useState(null);
  const [notifications,setNotifications]=useState([]);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    const load=()=>veterinaryGet('/dashboard').then(payload=>active&&setDashboard(payload.data)).catch(()=>active&&setError('Dashboard data could not be loaded.'));
    load();
    veterinaryGet('/notifications?limit=8').then(payload=>active&&setNotifications(payload.data||[])).catch(()=>{});
    const refresh=()=>load();
    window.addEventListener('agrivet-veterinary-update',refresh);
    return()=>{active=false;window.removeEventListener('agrivet-veterinary-update',refresh)};
  },[]);
  return (
    <>
      <PageHeader title="Veterinary Dashboard" subtitle="Overview of consultations, livestock health and disease activity." action={<button className="vet-btn primary" onClick={() => navigate('/vet-dashboard/field-visits')}><Plus size={15}/>Plan field visit</button>}/>
      {error&&<div className="vet-empty">{error}</div>}
      {!dashboard&&!error&&<div className="vet-empty">Loading dashboard...</div>}
      {dashboard&&<>
      <section className="vet-metrics">
        <Metric label="Registered farmers" value={dashboard.statistics.registeredFarmers} detail="Registered accounts" icon={Users}/>
        <Metric label="Livestock under care" value={dashboard.statistics.livestock} detail="Registered animals" tone="blue" icon={HeartPulse}/>
        <Metric label="Pending consultations" value={dashboard.statistics.pendingConsultations} detail="Awaiting review" tone="amber" icon={ClipboardCheck}/>
        <Metric label="Completed consultations" value={dashboard.statistics.completedConsultations} detail="Completed records" tone="green" icon={CheckCircle2}/>
        <Metric label="Active disease reports" value={dashboard.statistics.diseaseReports} detail="Non-rejected reports" tone="red" icon={Siren}/>
        <Metric label="Verified outbreaks" value={dashboard.statistics.verifiedOutbreaks} detail="Verified reports" tone="red" icon={AlertTriangle}/>
        <Metric label="Scheduled field visits" value={dashboard.statistics.scheduledFieldVisits} detail="Upcoming visits" tone="blue" icon={CalendarDays}/>
        <Metric label="Unread notifications" value={dashboard.statistics.unreadNotifications} detail="In-app notifications" tone="amber" icon={Bell}/>
      </section>
      <section className="vet-dashboard-grid">
        <article className="vet-card vet-chart-card">
          <div className="vet-card-head"><h3>Recent veterinary activity</h3><span>Latest consultations</span></div>
          <div className="vet-queue">{dashboard.recentConsultations.length?dashboard.recentConsultations.map(item=><button key={item._id}><div><b>{item.issue}</b><small>{item.farmer?.name||'Farmer'} · {item.status}</small></div><ChevronRight size={16}/></button>):<div className="vet-empty">No consultation activity.</div>}</div>
        </article>
        <article className="vet-card">
          <div className="vet-card-head"><h3>Priority queue</h3><button className="vet-text-action" onClick={() => navigate('/vet-dashboard/consultations')}>View all</button></div>
          <div className="vet-queue">
            {dashboard.recentConsultations.slice(0,3).map(item => <button key={item._id} onClick={() => navigate('/vet-dashboard/consultations')}><span className={`vet-priority ${String(item.priority||'medium').toLowerCase()}`}/><div><b>{item.issue}</b><small>{item.farmer?.name||'Farmer'} · {item.status}</small></div><ChevronRight size={16}/></button>)}
            {!dashboard.recentConsultations.length&&<div className="vet-empty">No pending activity.</div>}
          </div>
        </article>
        <article className="vet-card">
          <div className="vet-card-head"><h3>Disease reports</h3><span>Most recent</span></div>
          <div className="vet-status-list">{dashboard.recentReports.length?dashboard.recentReports.map(report=><div key={report._id}><span className={`dot ${report.status==='Verified'?'green':'amber'}`}/>{report.disease}<b>{report.status}</b></div>):<div>No disease reports.</div>}</div>
        </article>
        <article className="vet-card">
          <div className="vet-card-head"><h3>Notifications</h3><span>Recent</span></div>
          <div className="vet-status-list">{notifications.length?notifications.map(notification=><div key={notification._id}>{notification.title}<b>{notification.read?'Read':'Unread'}</b></div>):<div>No notifications.</div>}</div>
        </article>
      </section></>}
    </>
  );
}

function ConsultationsPage() {
  const [status, setStatus] = useState('All');
  const [query, setQuery] = useState('');
  const [items,setItems]=useState([]);
  const [error,setError]=useState('');
  useEffect(()=>{
    const params=new URLSearchParams();
    if(status!=='All')params.set('status',status);
    if(query)params.set('search',query);
    veterinaryGet(`/consultations?${params}`).then(payload=>{setItems(payload.data||[]);setError('')}).catch(()=>setError('Consultations could not be loaded.'));
  },[status,query]);
  async function updateStatus(item,nextStatus){
    try{
      await veterinaryRequest('PATCH',`/consultations/${item._id}`,{status:nextStatus});
      setItems(current=>current.map(row=>row._id===item._id?{...row,status:nextStatus}:row));
    }catch(error){setError(error.response?.data?.message||'Consultation status could not be updated.')}
  }
  return <>
    <PageHeader title="Consultation Management" subtitle="Review, assign and complete farmer consultations." action={<button className="vet-btn primary"><Plus size={15}/>New consultation</button>}/>
    <div className="vet-toolbar">
      <div className="vet-inline-search"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search consultations"/></div>
      <select value={status} onChange={e => setStatus(e.target.value)}><option>All</option><option>Pending</option><option>In review</option><option>Completed</option></select>
    </div>
    <div className="vet-table-card">
      <table><thead><tr><th>ID</th><th>Farmer</th><th>Livestock</th><th>Issue</th><th>Priority</th><th>Status</th><th>Date</th><th/></tr></thead><tbody>
        {items.map(item => <tr key={item._id}><td>{String(item._id).slice(-8)}</td><td>{item.farmer?.name||'—'}</td><td>{item.animal?.animalId||item.animalId||'—'}</td><td>{item.issue}</td><td><span className={`vet-badge ${String(item.priority||'').toLowerCase()}`}>{item.priority}</span></td><td><select aria-label={`Status for ${item._id}`} value={item.status} onChange={e=>updateStatus(item,e.target.value)}>{['Pending','Accepted','Scheduled','In review','Completed','Rejected','Cancelled'].map(value=><option key={value}>{value}</option>)}</select></td><td>{item.createdAt?new Date(item.createdAt).toLocaleDateString(): '—'}</td><td></td></tr>)}
      </tbody></table>
      {error&&<div className="vet-empty">{error}</div>}
      {!error&&!items.length && <div className="vet-empty">No consultations match your filters.</div>}
    </div>
  </>;
}

function FeaturePage({ title, subtitle, kind }) {
  const [query, setQuery] = useState('');
  const [rows,setRows]=useState([]);
  const [error,setError]=useState('');
  const isTable = ['farmers','livestock'].includes(kind);
  useEffect(()=>{
    if(!isTable)return;
    const endpoint=kind==='farmers'?'/farmers':'/livestock';
    veterinaryGet(`${endpoint}?search=${encodeURIComponent(query)}&limit=100`).then(payload=>{setRows(payload.data||[]);setError('')}).catch(()=>setError(`${title} could not be loaded.`));
  },[kind,isTable,query,title]);
  if(['health','visits','warnings','outbreaks'].includes(kind))return <>
    <PageHeader title={title} subtitle={subtitle}/>
    <VeterinaryCrudPanel kind={kind}/>
  </>;
  const filtered=rows;
  return <>
    <PageHeader title={title} subtitle={subtitle} action={['farmers','livestock','network','visits','warnings'].includes(kind) ? <button className="vet-btn primary"><Plus size={15}/>Add new</button> : null}/>
    {isTable ? <>
      <div className="vet-toolbar"><div className="vet-inline-search"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder={`Search ${kind}`}/></div></div>
      <div className="vet-table-card"><table><thead><tr>{(kind==='farmers'?['Farmer','Email','Location','Livestock']:['Animal ID','Name','Species','Health']).map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{kind==='farmers'?filtered.map(row=><tr key={row._id}><td>{row.name}</td><td>{row.email}</td><td>{row.farm?.district||row.farm?.name||'—'}</td><td>{row.livestockCount||0}</td></tr>):filtered.map(row=><tr key={row._id}><td>{row.animalId}</td><td>{row.name}</td><td>{row.species}</td><td>{row.healthStatus||'—'}</td></tr>)}</tbody></table>{error&&<div className="vet-empty">{error}</div>}{!error&&!filtered.length&&<div className="vet-empty">No records found.</div>}</div>
    </> : <FeaturePanel kind={kind}/>}
  </>;
}

function VeterinaryCrudPanel({kind}){
  const [items,setItems]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const config={
    health:{endpoint:'/health-records',title:'Health record',fields:[['animal','Animal ObjectId'],['farmer','Farmer ObjectId'],['diagnosis','Diagnosis'],['treatment','Treatment'],['status','Status']]},
    outbreaks:{endpoint:'/disease-reports',title:'Disease report',fields:[['disease','Disease'],['district','District'],['lat','Latitude'],['lng','Longitude'],['severity','Severity']]},
    visits:{endpoint:'/field-visits',title:'Field visit',fields:[['farmer','Farmer ObjectId'],['scheduledAt','Scheduled date/time'],['purpose','Purpose'],['district','District']]},
    warnings:{endpoint:'/warnings',title:'Disease warning',fields:[['title','Title'],['district','District'],['disease','Disease'],['severity','Severity'],['reason','Reason']]}
  }[kind];
  const load=()=>{
    setBusy(true);
    veterinaryGet(config.endpoint).then(payload=>{setItems(payload.data||[]);setError('')}).catch(()=>setError(`${config.title} records could not be loaded.`)).finally(()=>setBusy(false));
  };
  useEffect(load,[kind]);
  async function submit(event){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const body={};
    config.fields.forEach(([name])=>{if(form.get(name)!==''&&form.get(name)!==null)body[name]=form.get(name)});
    try{
      if(kind==='outbreaks')body.coordinates={lat:Number(body.lat),lng:Number(body.lng)};
      if(kind==='visits'){body.location={district:body.district};delete body.district}
      if(kind==='health')body.status||='Active';
      await veterinaryRequest('POST',config.endpoint,body);
      setMessage(`${config.title} saved.`);
      event.currentTarget.reset();
      load();
    }catch(requestError){setError(requestError.response?.data?.message||`${config.title} could not be saved.`)}
  }
  async function updateStatus(item,status){
    try{
      await veterinaryRequest('PATCH',`${config.endpoint}/${item._id}`,{status});
      setMessage('Status updated.');
      load();
    }catch(requestError){setError(requestError.response?.data?.message||'Status could not be updated.')}
  }
  return <div className="vet-crud">
    <form className="vet-card vet-crud-form" onSubmit={submit}>
      <div className="vet-card-head"><h3>Add {config.title}</h3></div>
      <div className="vet-crud-fields">{config.fields.map(([name,label])=>{
        if(name==='severity')return <label key={name}>{label}<select name={name} defaultValue="Moderate">{['Low','Moderate','High','Critical'].map(value=><option key={value}>{value}</option>)}</select></label>;
        if(name==='status')return <label key={name}>{label}<select name={name} defaultValue="Active">{['Active','Monitoring','Resolved'].map(value=><option key={value}>{value}</option>)}</select></label>;
        return <label key={name}>{label}<input name={name} type={name==='scheduledAt'?'datetime-local':'text'} required/></label>;
      })}</div>
      <button className="vet-btn primary" type="submit" disabled={busy}>Save {config.title}</button>
    </form>
    {error&&<div className="vet-empty vet-error">{error}</div>}
    {message&&<div className="vet-success">{message}</div>}
    <div className="vet-table-card"><table><thead><tr><th>Record</th><th>Status/Severity</th><th>Updated</th>{['outbreaks','visits','warnings'].includes(kind)&&<th>Actions</th>}</tr></thead><tbody>
      {items.map(item=><tr key={item._id}><td>{item.title||item.disease||item.diagnosis||item.purpose||item._id}</td><td>{item.status||item.severity||'—'}</td><td>{item.updatedAt?new Date(item.updatedAt).toLocaleString(): '—'}</td>
        {kind==='outbreaks'&&<td><button className="vet-text-action" type="button" onClick={()=>updateStatus(item,item.status==='Verified'?'Submitted':'Verified')}>{item.status==='Verified'?'Unverify':'Verify'}</button></td>}
        {kind==='visits'&&<td><button className="vet-text-action" type="button" onClick={()=>updateStatus(item,'Completed')}>Complete</button></td>}
        {kind==='warnings'&&<td><button className="vet-text-action" type="button" onClick={()=>updateStatus(item,item.status==='Published'?'Review':'Published')}>{item.status==='Published'?'Review':'Publish'}</button></td>}
      </tr>)}
    </tbody></table>{busy&&<div className="vet-empty">Loading...</div>}{!busy&&!items.length&&<div className="vet-empty">No records found.</div>}</div>
  </div>;
}

function FeaturePanel({ kind }) {
  const [items,setItems]=useState([]);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    const endpoint=kind==='map'?'/outbreaks':kind==='network'?'/network':kind==='news'?'/news':kind==='analytics'?'/analytics':kind==='visits'?'/field-visits':kind==='warnings'?'/warnings':kind==='notifications'?'/notifications':null;
    if(!endpoint){setMessage(kind==='settings'?'Settings: this veterinary settings workflow is not implemented yet.':kind==='support'?'Support: the veterinary support workflow is not implemented yet. Existing support APIs remain available through the Farmer dashboard.':'No records are available.');return;}
    veterinaryGet(endpoint).then(payload=>{
      if(kind==='news'){setItems(payload.data?.externalNews||[]);setMessage(payload.data?.configured?'External news source connected':'No authorized veterinary news source is configured.');}
      else {setItems(Array.isArray(payload.data)?payload.data:[]); if(!payload.data) setMessage('No records found.');}
    }).catch(()=>setMessage('Records could not be loaded.'));
  },[kind]);
  if(kind==='map') return <div className="vet-map-panel"><div className="vet-map-grid"/>{items.map((report,i)=><MapPin key={report._id} className={`vet-map-pin ${i%3===1?'pin-two':i%3===2?'pin-three':'pin-one'}`} fill="currentColor"/>)}<div className="vet-map-legend"><b>Verified outbreak reports</b>{items.length?<span>{items.length} records</span>:<span>No verified reports</span>}</div></div>;
  if(kind==='analytics') return <div className="vet-card vet-chart-card"><div className="vet-card-head"><h3>Veterinary analytics</h3></div><div className="vet-empty">{message||'Analytics are calculated from MongoDB records.'}</div></div>;
  if(kind==='news') return <div className="vet-feature-grid">{message&&<div className="vet-empty">{message}</div>}{items.map((item,i)=><article className="vet-card vet-feature-card" key={item.url||i}><small>External source</small><h3>{item.title||'Untitled'}</h3>{item.url&&<a href={item.url} target="_blank" rel="noreferrer">Open source</a>}</article>)}</div>;
  return <div className="vet-feature-grid">{message&&<div className="vet-empty">{message}</div>}{items.slice(0,12).map((item,i)=><article className="vet-card vet-feature-card" key={item._id||i}><small>{kind}</small><h3>{item.name||item.title||item.disease||item.issue||item.purpose||'Record'}</h3><span>{item.status||item.district||''}</span></article>)}</div>;
}

export default function VeterinaryDashboard() {
  return <VetShell/>;
}
