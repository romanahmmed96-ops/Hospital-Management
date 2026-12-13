import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, Ambulance, ArrowLeft, ArrowRight, Bell, Bot, Building2, CalendarDays,
  CheckCircle2, ChevronDown, CircleHelp, Clock3, Droplets, FileHeart, Globe2,
  HeartPulse, Hospital, Languages, LayoutDashboard, LifeBuoy, MapPin, Menu,
  MessageCircle, Moon, Navigation, Phone, Plus, Search, Settings, ShieldCheck,
  Siren, Stethoscope, Sun, UserRound, Users, X, Zap
} from "lucide-react";
import { Circle, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { Hospital as HospitalType, Page, Role } from "./types";

type CountryConfig = { code:string; name:string; nameBn:string; currency:string; locale:string; timeZone:string; emergency:string };
const countries: CountryConfig[] = [
  {code:"BD",name:"Bangladesh",nameBn:"বাংলাদেশ",currency:"BDT",locale:"bn-BD",timeZone:"Asia/Dhaka",emergency:"999"},
  {code:"IN",name:"India",nameBn:"ভারত",currency:"INR",locale:"en-IN",timeZone:"Asia/Kolkata",emergency:"112"},
  {code:"US",name:"United States",nameBn:"যুক্তরাষ্ট্র",currency:"USD",locale:"en-US",timeZone:"America/New_York",emergency:"911"},
  {code:"GB",name:"United Kingdom",nameBn:"যুক্তরাজ্য",currency:"GBP",locale:"en-GB",timeZone:"Europe/London",emergency:"999"},
  {code:"CA",name:"Canada",nameBn:"কানাডা",currency:"CAD",locale:"en-CA",timeZone:"America/Toronto",emergency:"911"},
  {code:"AU",name:"Australia",nameBn:"অস্ট্রেলিয়া",currency:"AUD",locale:"en-AU",timeZone:"Australia/Sydney",emergency:"000"},
  {code:"AE",name:"United Arab Emirates",nameBn:"সংযুক্ত আরব আমিরাত",currency:"AED",locale:"en-AE",timeZone:"Asia/Dubai",emergency:"999"}
];

const navItems: { id: Page; label: string; en: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: "dashboard", label: "ড্যাশবোর্ড", en: "Dashboard", icon: LayoutDashboard, group: "OVERVIEW" },
  { id: "emergency", label: "ইমার্জেন্সি সেন্টার", en: "Emergency Center", icon: Siren, group: "CARE" },
  { id: "map", label: "লাইভ লোকেশন ও ম্যাপ", en: "Live Location & Map", icon: MapPin, group: "CARE" },
  { id: "hospitals", label: "হাসপাতাল নেটওয়ার্ক", en: "Hospital Network", icon: Hospital, group: "CARE" },
  { id: "doctors", label: "ডাক্তার প্ল্যাটফর্ম", en: "Doctor Platform", icon: Stethoscope, group: "CARE" },
  { id: "blood", label: "ব্লাড ব্যাংক", en: "Blood Donation", icon: Droplets, group: "COMMUNITY" },
  { id: "ambulance", label: "অ্যাম্বুলেন্স", en: "Ambulance Portal", icon: Ambulance, group: "COMMUNITY" },
  { id: "chat", label: "কমিউনিটি চ্যাট", en: "Community Chat", icon: MessageCircle, group: "COMMUNITY" },
  { id: "ai", label: "AI হেলথ অ্যাসিস্ট্যান্ট", en: "AI Health Assistant", icon: Bot, group: "INTELLIGENCE" },
  { id: "health", label: "আমার স্বাস্থ্য", en: "My Health", icon: FileHeart, group: "INTELLIGENCE" },
  { id: "clinical", label: "রোগী ও মেডিকেল রেকর্ড", en: "Patient Care Records", icon: FileHeart, group: "MANAGEMENT" },
  { id: "admin", label: "অ্যাডমিন কন্ট্রোল", en: "Admin Control", icon: ShieldCheck, group: "MANAGEMENT" },
  { id: "region", label: "দেশ ও ভাষা", en: "Country & Language", icon: Globe2, group: "MANAGEMENT" }
];

const demoDoctors = [
  { id: 1, name: "ডঃ আরমান হোসেন", qualification: "MBBS, FCPS", department: "Cardiology", fee: 1000, initials: "আ" },
  { id: 2, name: "ডঃ নুসরাত জাহান", qualification: "MBBS, MD", department: "Medicine", fee: 800, initials: "ন" },
  { id: 3, name: "ডঃ সাদমান কবির", qualification: "MBBS, MS", department: "Orthopedics", fee: 1200, initials: "স" },
  { id: 4, name: "ডঃ ফারিহা রহমান", qualification: "MBBS, FCPS", department: "Cardiology", fee: 1000, initials: "ফ" }
];

const demoDonors = [
  { name: "রাফসান আহমেদ", bloodGroup: "O+", location: "মিরপুর", phone: "", lastDonationDate: "2025-10-10" }
];

function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [history, setHistory] = useState<Page[]>([]);
  const [dark, setDark] = useState(true);
  const [lang, setLang] = useState<"bn" | "en">(() => typeof window !== "undefined" && localStorage.getItem("medicare.language") === "en" ? "en" : "bn");
  const [countryCode, setCountryCode] = useState(() => typeof window !== "undefined" ? (localStorage.getItem("medicare.country") || "BD") : "BD");
  const country = countries.find(c=>c.code===countryCode) || countries[0];
  const [role, setRole] = useState<Role>("Public");
  const [account, setAccount] = useState<{id:string;name:string;email:string;role:string}|null>(null);
  const [accessToken, setAccessToken] = useState<string>("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login"|"register">("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notice, setNotice] = useState("জরুরি সেবার জন্য স্থানীয় যাচাইকৃত জরুরি নম্বর ব্যবহার করুন। এই Build 04 একটি প্রোটোটাইপ।");
  const [showNotifications, setShowNotifications] = useState(false);
  const [hospitalList, setHospitalList] = useState<HospitalType[]>([]);
  const [selectedHospital, setSelectedHospital] = useState<HospitalType | null>(null);
  const [location, setLocation] = useState<{lat:number;lon:number;label:string} | null>(null);
  const [mapBusy, setMapBusy] = useState(false);
  const [trafficDemo, setTrafficDemo] = useState(false);
  const [doctorFilter, setDoctorFilter] = useState("All");
  const [selectedDoctor, setSelectedDoctor] = useState<(typeof demoDoctors)[number] | null>(null);
  const [appointments, setAppointments] = useState<{name:string;doctor:string;date:string}[]>([]);
  const [donors, setDonors] = useState<{name:string;bloodGroup:string;location:string;phone:string;lastDonationDate:string}[]>([]);
  const [seekers, setSeekers] = useState<{name:string;bloodGroup:string;location:string;phone:string}[]>([]);
  const [ambulanceRequests, setAmbulanceRequests] = useState<{patient:string;pickup:string;hospital:string;status:string}[]>([]);
  const [messages, setMessages] = useState([{sender:"মেডিকেয়ার সিস্টেম",text:"জরুরি প্রয়োজনে স্থানীয় জরুরি সেবায় যোগাযোগ করুন।",time:"এখন"}]);
  const [chatText, setChatText] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessages, setAiMessages] = useState<{role:string;text:string}[]>([
    {role:"assistant",text:"স্বাস্থ্যবিষয়ক সাধারণ তথ্য, রিপোর্টের পরিভাষা বা স্বাস্থ্যশিক্ষা সম্পর্কে প্রশ্ন করতে পারেন। আমি রোগ নির্ণয় বা চিকিৎসার বিকল্প নই।"}
  ]);
  const [toast, setToast] = useState("");

  const isBn = lang === "bn";
  const t = (bn: string, en: string) => isBn ? bn : en;
  const navigate = (next: Page) => {
    if (next !== page) setHistory(h => [...h, page]);
    setPage(next); setMobileOpen(false); setSelectedHospital(null);
    window.scrollTo({top:0,behavior:"smooth"});
  };
  const goBack = () => {
    const previous = history[history.length - 1];
    if (previous) { setPage(previous); setHistory(h => h.slice(0,-1)); }
    else setPage("dashboard");
    setSelectedHospital(null);
  };
  const notify = (msg: string) => { setToast(msg); window.setTimeout(() => setToast(""), 3200); };

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  useEffect(() => { localStorage.setItem("medicare.language",lang); document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { localStorage.setItem("medicare.country",country.code); }, [country.code]);

  useEffect(() => {
    const api = import.meta.env.VITE_API_URL || "http://localhost:4000";
    fetch(`${api}/api/auth/refresh`, { method:"POST", credentials:"include" })
      .then(async r => r.ok ? r.json() : null)
      .then(data => { if (data?.accessToken && data?.user) { setAccessToken(data.accessToken); setAccount(data.user); setRole(mapRole(data.user.role)); } })
      .catch(() => {});
  }, []);

  const submitAuth = async (form: FormData) => {
    setAuthBusy(true);
    const api = import.meta.env.VITE_API_URL || "http://localhost:4000";
    const path = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
    const payload = authMode === "login"
      ? { email:String(form.get("email")||""), password:String(form.get("password")||"") }
      : { name:String(form.get("name")||""), email:String(form.get("email")||""), phone:String(form.get("phone")||""), password:String(form.get("password")||"") };
    try {
      const response = await fetch(`${api}${path}`, { method:"POST", credentials:"include", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Authentication failed");
      setAccessToken(data.accessToken); setAccount(data.user); setRole(mapRole(data.user.role)); setAuthOpen(false);
      notify(authMode === "login" ? "সফলভাবে লগইন হয়েছে।" : "অ্যাকাউন্ট তৈরি হয়েছে।");
    } catch (error:any) { notify(authMessage(error.message)); }
    finally { setAuthBusy(false); }
  };

  const logout = async () => {
    const api = import.meta.env.VITE_API_URL || "http://localhost:4000";
    try { await fetch(`${api}/api/auth/logout`, {method:"POST",credentials:"include",headers:accessToken?{Authorization:`Bearer ${accessToken}`}:{}}); } catch {}
    setAccessToken(""); setAccount(null); setRole("Public"); notify("লগআউট সম্পন্ন হয়েছে।");
  };

  const apiRequest = async (path:string, options:RequestInit={}) => {
    if (!accessToken) throw new Error("AUTH_REQUIRED");
    const api = import.meta.env.VITE_API_URL || "http://localhost:4000";
    const headers = new Headers(options.headers);
    headers.set("Content-Type","application/json");
    headers.set("Authorization",`Bearer ${accessToken}`);
    const response = await fetch(`${api}${path}`, { ...options, headers });
    if (response.status === 204) return null;
    const data = await response.json().catch(()=>({error:"INVALID_SERVER_RESPONSE"}));
    if (!response.ok) throw new Error(data.error || "REQUEST_FAILED");
    return data;
  };

  useEffect(() => {
    if (!accessToken) { setAppointments([]); return; }
    let cancelled=false;
    const loadCommunity=async()=>{
      try {
        const [a,d,b,am]=await Promise.all([
          apiRequest("/api/community/appointments"),apiRequest("/api/community/blood/donors"),
          apiRequest("/api/community/blood/requests"),apiRequest("/api/community/ambulance/requests")
        ]);
        if(cancelled) return;
        setAppointments((a.appointments||[]).map((x:any)=>({name:x.patientName,doctor:x.doctorName,date:String(x.appointmentDate).slice(0,10)})));
        setDonors((d.donors||[]).map((x:any)=>({name:x.name,bloodGroup:x.bloodGroup,location:x.area,phone:x.phone,lastDonationDate:x.lastDonationDate?String(x.lastDonationDate).slice(0,10):""})));
        setSeekers((b.requests||[]).map((x:any)=>({name:x.patientName,bloodGroup:x.bloodGroup,location:x.area,phone:x.phone})));
        setAmbulanceRequests((am.requests||[]).map((x:any)=>({patient:x.patientName,pickup:x.pickupAddress,hospital:x.destinationHospital,status:x.status})));
      } catch (e:any) { if(e.message!=="AUTH_REQUIRED"&&!cancelled) notify("সার্ভার থেকে কমিউনিটি ডেটা লোড করা যায়নি: "+e.message); }
    };
    loadCommunity();
    return ()=>{cancelled=true;};
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken || page!=="chat") return;
    let cancelled=false;
    const loadMessages=async()=>{try{const data=await apiRequest("/api/community/chat/messages");if(!cancelled)setMessages((data.messages||[]).map((m:any)=>({sender:m.sender,text:m.text,time:new Date(m.time).toLocaleTimeString()})));}catch{}}
    loadMessages(); const timer=window.setInterval(loadMessages,5000);
    return ()=>{cancelled=true;window.clearInterval(timer);};
  }, [accessToken,page]);

  const requestLocation = () => {
    if (!navigator.geolocation) { notify("এই ব্রাউজারে Location API পাওয়া যায়নি।"); return; }
    setMapBusy(true);
    navigator.geolocation.getCurrentPosition(async pos => {
      const lat = pos.coords.latitude, lon = pos.coords.longitude;
      let label = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`);
        if (r.ok) { const j = await r.json(); label = j.address?.city || j.address?.town || j.address?.suburb || j.display_name || label; }
      } catch {}
      setLocation({lat,lon,label}); setMapBusy(false);
      notify("আপনার অনুমতিতে লোকেশন পাওয়া গেছে।");
      fetchHospitals(lat,lon);
    }, () => { setMapBusy(false); notify("লোকেশন অনুমতি পাওয়া যায়নি। Map-এর জন্য location permission দিন।"); }, {enableHighAccuracy:true,timeout:12000});
  };

  const fetchHospitals = async (lat:number, lon:number) => {
    setMapBusy(true);
    const query = `[out:json][timeout:20];(node["amenity"~"hospital|clinic"](around:12000,${lat},${lon});way["amenity"~"hospital|clinic"](around:12000,${lat},${lon});relation["amenity"~"hospital|clinic"](around:12000,${lat},${lon}););out center tags;`;
    try {
      const response = await fetch("https://overpass-api.de/api/interpreter", {method:"POST",body:query});
      if (!response.ok) throw new Error("Overpass request failed");
      const data = await response.json();
      const list: HospitalType[] = (data.elements || []).map((e:any) => {
        const lat2 = e.lat ?? e.center?.lat, lon2 = e.lon ?? e.center?.lon;
        if (typeof lat2 !== "number" || typeof lon2 !== "number") return null;
        const tags = e.tags || {};
        const d = distance(lat,lon,lat2,lon2);
        return {id:String(e.id),name:tags.name || tags["name:en"] || "নামবিহীন স্বাস্থ্যসেবা কেন্দ্র",lat:lat2,lon:lon2,address:[tags["addr:suburb"],tags["addr:city"],tags["addr:street"]].filter(Boolean).join(", ") || "OpenStreetMap-এ ঠিকানা দেওয়া নেই",distanceKm:d,phone:tags.phone || tags["contact:phone"],source:"OpenStreetMap" as const};
      }).filter(Boolean).sort((a:HospitalType,b:HospitalType)=>(a.distanceKm||0)-(b.distanceKm||0)).slice(0,30);
      setHospitalList(list);
      if (!list.length) notify("এই এলাকায় OpenStreetMap-এ হাসপাতালের তথ্য পাওয়া যায়নি।");
    } catch { notify("Hospital Search সাময়িকভাবে পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।"); }
    finally { setMapBusy(false); }
  };

  const distance = (a:number,b:number,c:number,d:number) => {
    const rad = (x:number) => x*Math.PI/180, R=6371;
    const x=rad(c-a), y=rad(d-b);
    const q=Math.sin(x/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(y/2)**2;
    return Math.round(R*2*Math.atan2(Math.sqrt(q),Math.sqrt(1-q))*10)/10;
  };

  const currentPage = navItems.find(n => n.id === page)!;
  const doctors = useMemo(() => doctorFilter === "All" ? demoDoctors : demoDoctors.filter(d=>d.department===doctorFilter),[doctorFilter]);

  return (
    <div className="app-shell">
      <div className="emergency-strip"><span className="alert-tag"><Siren size={14}/>{t("ইমার্জেন্সি নোটিশ","EMERGENCY NOTICE")}</span><div className="ticker">{notice}</div><a href={`tel:${country.emergency}`} className="hotline">{country.emergency}</a></div>
      <div className="app-layout">
        <aside className={`sidebar ${mobileOpen?"sidebar-open":""}`}>
          <div className="brand" onClick={()=>navigate("dashboard")} role="button" tabIndex={0}>
            <div className="brand-mark"><HeartPulse size={24}/></div><div><strong>MEDI<span>CARE</span></strong><small>GLOBAL HEALTH NETWORK</small></div>
            <button className="icon-btn mobile-close" onClick={e=>{e.stopPropagation();setMobileOpen(false)}}><X size={18}/></button>
          </div>
          <div className="sidebar-label">{t("ওয়ার্কস্পেস","WORKSPACE")}</div>
          {["OVERVIEW","CARE","COMMUNITY","INTELLIGENCE","MANAGEMENT"].map(group=>(
            <div className="nav-group" key={group}>
              <div className="nav-group-title">{group}</div>
              {navItems.filter(n=>n.group===group).map(item=>{
                const Icon=item.icon; return <button key={item.id} className={`nav-item ${page===item.id?"active":""}`} onClick={()=>navigate(item.id)}><Icon size={17}/><span>{isBn?item.label:item.en}</span>{item.id==="emergency"&&<i className="nav-dot"/>}</button>;
              })}
            </div>
          ))}
          <div className="sidebar-bottom">
            <div className="secure-note"><ShieldCheck size={16}/><span>{t("নিরাপত্তা ও গোপনীয়তা","Privacy & security")}<small>{t("প্রোটোটাইপ মোড","Prototype mode")}</small></span></div>
            <div className="profile-mini"><div className="avatar">{account?.name?.slice(0,1)||"MG"}</div><div><b>{account?.name || t("অতিথি ব্যবহারকারী","Guest User")}</b><small>{account?.role || "Public"}</small></div><Settings size={16}/></div>
          </div>
        </aside>

        <main className="main-area">
          <header className="topbar">
            <div className="topbar-left"><button className="icon-btn menu-btn" onClick={()=>setMobileOpen(true)}><Menu/></button><div className="breadcrumb">{t("স্বাস্থ্যসেবা","Healthcare")} <span>/</span> <b>{isBn?currentPage.label:currentPage.en}</b></div></div>
            <div className="top-actions">
              <select className="region-select" aria-label="Country" value={country.code} onChange={e=>setCountryCode(e.target.value)}>{countries.map(c=><option key={c.code} value={c.code}>{c.code}</option>)}</select>
              <select className="region-select language-select" aria-label="Language" value={lang} onChange={e=>setLang(e.target.value as "bn"|"en")}><option value="bn">বাংলা</option><option value="en">English</option></select>
              {account ? <button className="btn btn-ghost auth-top-btn" onClick={logout}>{t("লগআউট","Log out")}</button> : <button className="btn btn-primary auth-top-btn" onClick={()=>{setAuthMode("login");setAuthOpen(true)}}>{t("লগইন / রেজিস্টার","Login / Register")}</button>}
              <button className="icon-btn" onClick={()=>setDark(!dark)} title="Theme">{dark?<Sun size={17}/>:<Moon size={17}/>}</button>
              <div className="notification-wrap"><button className="icon-btn notification-btn" onClick={()=>setShowNotifications(!showNotifications)}><Bell size={17}/><i/></button>{showNotifications&&<div className="notification-pop"><b>{t("নোটিফিকেশন","Notifications")}</b><p>{t("এটি Build 02-এর লোকাল নোটিফিকেশন প্যানেল।","Local notification panel in Build 01.")}</p><small>{t("এখনো কোনো সার্ভার নোটিফিকেশন নেই।","No server notifications yet.")}</small></div>}</div>
            </div>
          </header>

          <div className="content-wrap">
            {page!=="dashboard"&&<button className="back-link" onClick={goBack}><ArrowLeft size={15}/>{t("আগের পেজে ফিরুন","Go back")}</button>}
            {page==="dashboard"&&<Dashboard t={t} navigate={navigate} hospitalCount={hospitalList.length} location={location?.label} appointments={appointments.length}/>}
            {page==="emergency"&&<EmergencyPage t={t} emergencyNumber={country.emergency} countryName={isBn?country.nameBn:country.name} location={location} onLocate={requestLocation} onRequest={async(hospital,phone)=>{try{await apiRequest("/api/community/ambulance/requests",{method:"POST",body:JSON.stringify({patientName:account?.name||"Emergency requester",phone,pickupAddress:location?.label||"Location not provided",destinationHospital:hospital,...(location?{latitude:location.lat,longitude:location.lon}:{})})});notify("অনুরোধ সার্ভারে সংরক্ষিত হয়েছে। Dispatch নিশ্চিত নয়।");const d=await apiRequest("/api/community/ambulance/requests");setAmbulanceRequests((d.requests||[]).map((x:any)=>({patient:x.patientName,pickup:x.pickupAddress,hospital:x.destinationHospital,status:x.status})));}catch(e:any){notify(e.message==="AUTH_REQUIRED"?"অনুরোধের আগে লগইন করুন।":"অনুরোধ জমা হয়নি: "+e.message);}}}/> }
            {page==="map"&&<MapPage t={t} location={location} hospitals={hospitalList} busy={mapBusy} traffic={trafficDemo} onLocate={requestLocation} onRefresh={()=>location&&fetchHospitals(location.lat,location.lon)} onTraffic={()=>setTrafficDemo(!trafficDemo)} onSelect={h=>{setSelectedHospital(h);navigate("hospitals");setSelectedHospital(h);}}/>}
            {page==="hospitals"&&<HospitalPage t={t} hospitals={hospitalList} selected={selectedHospital} onSelect={setSelectedHospital} onLocate={requestLocation} busy={mapBusy}/>}
            {page==="doctors"&&<DoctorPage t={t} token={accessToken} role={role} onNotice={notify} doctors={doctors} filter={doctorFilter} setFilter={setDoctorFilter} selected={selectedDoctor} setSelected={setSelectedDoctor} onBook={async(name,date,phone,mode)=>{try{await apiRequest("/api/community/appointments",{method:"POST",body:JSON.stringify({patientName:name,phone,doctorName:selectedDoctor?.name||"Doctor",department:selectedDoctor?.department||"General",appointmentDate:new Date(date).toISOString(),consultationMode:mode})});setAppointments(a=>[...a,{name,doctor:selectedDoctor?.name||"",date:date.slice(0,10)}]);notify("Appointment request সার্ভারে জমা হয়েছে; হাসপাতালের confirmation এখনো পাওয়া যায়নি।");setSelectedDoctor(null);}catch(e:any){notify(e.message==="AUTH_REQUIRED"?"Appointment request-এর আগে লগইন করুন।":"Request জমা হয়নি: "+e.message);}}}/> }
            {page==="blood"&&<BloodPage t={t} donors={donors} seekers={seekers} onDonor={async d=>{try{await apiRequest("/api/community/blood/donors",{method:"POST",body:JSON.stringify({name:d.name,bloodGroup:d.bloodGroup,area:d.location,phone:d.phone,lastDonationDate:d.lastDonationDate||undefined})});notify("Donor profile সার্ভারে সংরক্ষিত হয়েছে। তথ্য এখনো যাচাই হয়নি।");const data=await apiRequest("/api/community/blood/donors");setDonors((data.donors||[]).map((x:any)=>({name:x.name,bloodGroup:x.bloodGroup,location:x.area,phone:x.phone,lastDonationDate:x.lastDonationDate?String(x.lastDonationDate).slice(0,10):""})));}catch(e:any){notify(e.message==="AUTH_REQUIRED"?"Donor registration-এর আগে লগইন করুন।":"জমা হয়নি: "+e.message);}}} onSeeker={async s=>{try{await apiRequest("/api/community/blood/requests",{method:"POST",body:JSON.stringify({patientName:s.name,bloodGroup:s.bloodGroup,area:s.location,phone:s.phone})});notify("Blood request সার্ভারে সংরক্ষিত হয়েছে।");const data=await apiRequest("/api/community/blood/requests");setSeekers((data.requests||[]).map((x:any)=>({name:x.patientName,bloodGroup:x.bloodGroup,location:x.area,phone:x.phone})));}catch(e:any){notify(e.message==="AUTH_REQUIRED"?"Blood request-এর আগে লগইন করুন।":"জমা হয়নি: "+e.message);}}}/> }
            {page==="ambulance"&&<AmbulancePage t={t} token={accessToken} role={role} onNotice={notify} requests={ambulanceRequests} onRequest={async r=>{try{await apiRequest("/api/community/ambulance/requests",{method:"POST",body:JSON.stringify({patientName:r.patient,phone:r.phone,pickupAddress:r.pickup,destinationHospital:r.hospital})});notify("Request সার্ভারে সংরক্ষিত হয়েছে; dispatch নিশ্চিত নয়।");const data=await apiRequest("/api/community/ambulance/requests");setAmbulanceRequests((data.requests||[]).map((x:any)=>({patient:x.patientName,pickup:x.pickupAddress,hospital:x.destinationHospital,status:x.status})));}catch(e:any){notify(e.message==="AUTH_REQUIRED"?"Ambulance request-এর আগে লগইন করুন।":"জমা হয়নি: "+e.message);}}}/> }
            {page==="chat"&&<ChatPage t={t} messages={messages} text={chatText} setText={setChatText} onSend={async()=>{if(!chatText.trim())return;try{await apiRequest("/api/community/chat/messages",{method:"POST",body:JSON.stringify({body:chatText.trim()})});setChatText("");const data=await apiRequest("/api/community/chat/messages");setMessages((data.messages||[]).map((m:any)=>({sender:m.sender,text:m.text,time:new Date(m.time).toLocaleTimeString()})));}catch(e:any){notify(e.message==="AUTH_REQUIRED"?"Chat ব্যবহার করতে লগইন করুন।":"বার্তা পাঠানো যায়নি: "+e.message);}}}/>}
            {page==="ai"&&<AIPage t={t} prompt={aiPrompt} setPrompt={setAiPrompt} messages={aiMessages} busy={aiBusy} onSend={async()=>{const question=aiPrompt.trim();if(!question||aiBusy)return;if(!accessToken){notify("AI Assistant ব্যবহার করতে আগে লগইন করুন।");return;}const prior=aiMessages.filter(m=>m.role==="user"||m.role==="assistant").slice(-8).map(m=>({role:m.role,content:m.text.slice(0,1200)}));setAiMessages(m=>[...m,{role:"user",text:question}]);setAiPrompt("");setAiBusy(true);try{const data=await apiRequest("/api/ai/chat",{method:"POST",body:JSON.stringify({message:question,history:prior})});setAiMessages(m=>[...m,{role:"assistant",text:data.answer}]);}catch(e:any){const message=e.message==="AUTH_REQUIRED"?"AI ব্যবহার করতে লগইন করুন।":e.message==="AI_NOT_CONFIGURED"?"সার্ভারে OpenAI API Key সেট করা হয়নি। server/.env ফাইলে সেট করে Backend Restart করুন।":"এই মুহূর্তে AI উত্তর দিতে পারছে না। পরে আবার চেষ্টা করুন।";setAiMessages(m=>[...m,{role:"assistant",text:message}]);}finally{setAiBusy(false);}}}/> }
            {page==="health"&&<HealthPage t={t}/>}
            {page==="clinical"&&<ClinicalPage t={t} role={role} token={accessToken} onNotice={notify}/>} 
            {page==="admin"&&<AdminPage t={t} role={role} token={accessToken} onNotice={notify}/> }
            {page==="region"&&<RegionSettings t={t} country={country} countries={countries} onCountry={setCountryCode} lang={lang} onLanguage={setLang}/>}
          </div>
          <footer className="footer"><span>© 2026 MEDICARE Global</span><span><ShieldCheck size={13}/> {t("Build 09 · International support","Build 09 · International support")}</span></footer>
        </main>
      </div>
      {authOpen&&<AuthModal mode={authMode} setMode={setAuthMode} busy={authBusy} onClose={()=>setAuthOpen(false)} onSubmit={submitAuth} t={t}/>}
      {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
    </div>
  );
}


function ClinicalPage({t,role,token,onNotice}:{t:(a:string,b:string)=>string;role:Role;token:string;onNotice:(v:string)=>void}) {
  const [records,setRecords]=useState<any[]>([]);
  const [patientId,setPatientId]=useState("");
  const [recordType,setRecordType]=useState("VISIT_NOTE");
  const [title,setTitle]=useState("");
  const [summary,setSummary]=useState("");
  const [busy,setBusy]=useState(false);
  const api=import.meta.env.VITE_API_URL||"http://localhost:4000";
  const headers={"Content-Type":"application/json",Authorization:`Bearer ${token}`};
  const loadMine=async()=>{
    if(!token||role!=="Patient")return;
    setBusy(true);
    try { const r=await fetch(`${api}/api/clinical/mine`,{headers}); const d=await r.json(); if(!r.ok)throw new Error(d.error||"Could not load records"); setRecords(d.records||[]); }
    catch(e:any){onNotice(e.message);}
    finally{setBusy(false);}
  };
  const loadPatient=async()=>{
    if(!patientId.trim())return onNotice("Patient account ID দিন।");
    setBusy(true);
    try {const r=await fetch(`${api}/api/clinical/patients/${encodeURIComponent(patientId.trim())}`,{headers});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load patient records");setRecords(d.records||[]);}
    catch(e:any){onNotice(e.message);}
    finally{setBusy(false);}
  };
  useEffect(()=>{loadMine();},[token,role]);
  const createRecord=async()=>{
    if(!patientId.trim()||!title.trim()||!summary.trim())return onNotice("Patient ID, title ও summary পূরণ করুন।");
    setBusy(true);
    try{const r=await fetch(`${api}/api/clinical`,{method:"POST",headers,body:JSON.stringify({patientId:patientId.trim(),recordType,title,summary})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Record save failed");onNotice("Clinical record সংরক্ষিত হয়েছে।");setTitle("");setSummary("");await loadPatient();}
    catch(e:any){onNotice(e.message);}
    finally{setBusy(false);}
  };
  return <>
    <SectionTitle eyebrow="BUILD 07 · PATIENT CARE" title={t("রোগী ও মেডিকেল রেকর্ড","Patient Care Records")} subtitle={t("অনুমোদিত provider-এর মাধ্যমে নিরাপদ patient record workflow।","Patient-owned records with provider-scoped access control.")}/>
    {!token?<div className="notice-box"><ShieldCheck/> {t("এই মডিউল ব্যবহার করতে লগইন করুন।","Sign in to use this module.")}</div>
    :role==="Patient"?<div className="panel">
      <div className="panel-head"><div><div className="eyebrow">MY HEALTH RECORDS</div><h3>{t("আমার মেডিকেল রেকর্ড","My Medical Records")}</h3></div><button className="btn btn-soft" onClick={loadMine} disabled={busy}>{busy?"Loading…":"Refresh"}</button></div>
      <p className="muted">{t("আপনার নিজের অ্যাকাউন্টের সঙ্গে যুক্ত রেকর্ডই এখানে দেখা যাবে।","Only records belonging to your account are shown here.")}</p>
      {records.length?records.map(r=><div className="panel record-card" key={r.id}><div className="eyebrow">{r.recordType.replace(/_/g," ")} · {new Date(r.recordedAt).toLocaleString()}</div><h3>{r.title}</h3><p>{r.summary}</p><small>{r.provider?.displayName||"Verified provider"}</small></div>):<p className="muted">{busy?"Loading records…":t("এখনো কোনো provider record যোগ করেননি।","No provider records have been added yet.")}</p>}
    </div>
    :role==="Doctor"?<div className="panel">
      <div className="panel-head"><div><div className="eyebrow">VERIFIED DOCTOR WORKSPACE</div><h3>Patient clinical records</h3></div></div>
      <div className="notice-box"><ShieldCheck/> Patient ID দিয়ে শুধু আপনার confirmed/completed appointment-সম্পর্কিত রোগীর record access করা যাবে।</div>
      <label className="field-label">Patient account ID</label><input className="field" value={patientId} onChange={e=>setPatientId(e.target.value)} placeholder="Patient user ID"/>
      <button className="btn btn-soft" onClick={loadPatient} disabled={busy}>Load patient records</button>
      <div className="two-col">
        <div><label className="field-label">Record type</label><select className="field" value={recordType} onChange={e=>setRecordType(e.target.value)}><option value="VISIT_NOTE">Visit note</option><option value="LAB_RESULT">Lab result</option><option value="DISCHARGE_SUMMARY">Discharge summary</option><option value="FOLLOW_UP">Follow-up</option></select></div>
        <div><label className="field-label">Title</label><input className="field" value={title} onChange={e=>setTitle(e.target.value)} maxLength={160}/></div>
      </div>
      <label className="field-label">Clinical summary (max 3000 characters)</label><textarea className="field" value={summary} onChange={e=>setSummary(e.target.value)} maxLength={3000} rows={4}/>
      <button className="btn btn-primary" onClick={createRecord} disabled={busy}>Save clinical record</button>
      <div className="record-list">{records.map(r=><div className="panel record-card" key={r.id}><div className="eyebrow">{r.recordType.replace(/_/g," ")} · {new Date(r.recordedAt).toLocaleString()}</div><h3>{r.title}</h3><p>{r.summary}</p></div>)}</div>
    </div>
    :<div className="emergency-warning"><ShieldCheck/><div><b>Access restricted</b><p>এই workflow-তে patient account অথবা verified doctor account প্রয়োজন। Hospital and admin clinical record authoring এই build-এ সক্রিয় নয়।</p></div></div>}
    <div className="notice-box"><ShieldCheck/> {t("এটি clinical documentation workflow; চিকিৎসা পরামর্শ নয়। Production ব্যবহারের আগে privacy আইন, consent, encryption, backup ও clinical governance review আবশ্যক।","This is a clinical documentation workflow, not medical advice. Production use requires privacy/legal review, consent controls, encryption, backups, and clinical governance.")}</div>
  </>;
}

function SectionTitle({eyebrow,title,subtitle,action}:{eyebrow:string;title:string;subtitle:string;action?:React.ReactNode}) {
  return <div className="section-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>;
}
function Dashboard({t,navigate,hospitalCount,location,appointments}:{t:(a:string,b:string)=>string;navigate:(p:Page)=>void;hospitalCount:number;location?:string;appointments:number}) {
  const cards=[["Live Location","লাইভ লোকেশন","MapPin", "map"],["Hospital Network","হাসপাতাল নেটওয়ার্ক","Hospital","hospitals"],["Doctor Platform","ডাক্তার প্ল্যাটফর্ম","Stethoscope","doctors"],["Blood Bank","ব্লাড ব্যাংক","Droplets","blood"],["Emergency Center","ইমার্জেন্সি সেন্টার","Siren","emergency"],["AI Health Assistant","AI হেলথ অ্যাসিস্ট্যান্ট","Bot","ai"]] as const;
  const icons=[MapPin,Hospital,Stethoscope,Droplets,Siren,Bot];
  return <>
    <div className="hero-panel"><div className="hero-copy"><div className="eyebrow light">GLOBAL DIGITAL HEALTHCARE ECOSYSTEM</div><h1>{t("স্বাস্থ্যসেবার নতুন সংযোগ","Healthcare, connected.")}<br/><span>{t("একটি প্ল্যাটফর্মে","One global platform.")}</span></h1><p>{t("জরুরি সেবা, হাসপাতাল, চিকিৎসক ও স্বাস্থ্যতথ্য—এক জায়গায় সংগঠিত করার একটি ডিজিটাল উদ্যোগ।","Connecting emergency care, hospitals, doctors and health information in one digital platform.")}</p><div className="hero-actions"><button className="btn btn-primary" onClick={()=>navigate("emergency")}><Siren size={16}/>{t("ইমার্জেন্সি সেন্টার","Emergency center")}</button><button className="btn btn-ghost" onClick={()=>navigate("map")}><Globe2 size={16}/>{t("ম্যাপ দেখুন","Explore map")}</button></div></div><div className="hero-orbit"><div className="orbit-ring ring-one"/><div className="orbit-ring ring-two"/><div className="orbit-core"><HeartPulse size={46}/></div><span className="orbit-chip chip-a"><Activity size={14}/> HEALTH</span><span className="orbit-chip chip-b"><Globe2 size={14}/> GLOBAL</span><span className="orbit-chip chip-c"><ShieldCheck size={14}/> SECURE</span></div></div>
    <div className="welcome-row"><div><h2>{t("আপনার হেলথকেয়ার ওয়ার্কস্পেস","Your healthcare workspace")}</h2><p>{location?`${t("বর্তমান লোকেশন: ","Current location: ")}${location}`:t("লোকেশন শেয়ার করলে কাছের হাসপাতাল খুঁজতে পারবেন।","Share location to discover nearby healthcare facilities.")}</p></div><div className="status-pill"><i/> {t("বাংলাদেশ পাইলট · Build 01","Bangladesh pilot · Build 01")}</div></div>
    <div className="stat-grid"><Stat icon={Hospital} label={t("খুঁজে পাওয়া প্রতিষ্ঠান","Facilities found")} value={String(hospitalCount)} detail="OpenStreetMap" tone="blue"/><Stat icon={CalendarDays} label={t("Appointment Request","Appointment requests")} value={String(appointments)} detail={t("লোকাল প্রোটোটাইপ","Local prototype")} tone="purple"/><Stat icon={Globe2} label={t("Launch Region","Launch region")} value="Bangladesh" detail={t("Global-ready architecture","Global-ready architecture")} tone="teal"/><Stat icon={ShieldCheck} label={t("Data Integrity","Data integrity")} value="Verified" detail={t("শুধু যাচাইকৃত হলে Live","Live only when verified")} tone="green"/></div>
    <div className="module-heading"><div><div className="eyebrow">PLATFORM MODULES</div><h2>{t("সার্ভিস এক্সপ্লোর করুন","Explore platform modules")}</h2></div><span>{t("সব মডিউল","All modules")} <ArrowRight size={14}/></span></div>
    <div className="module-grid">{cards.map((c,i)=>{const Icon=icons[i];return <button className="module-card" key={c[3]} onClick={()=>navigate(c[3] as Page)}><div className={`module-icon tone-${i}`}><Icon size={21}/></div><div><b>{t(c[1],c[0])}</b><small>{["Location & nearby services","Verified healthcare facilities","Find doctors & request appointment","Donor and blood request directory","Emergency support workflow","Health information assistant"][i]}</small></div><ArrowRight className="module-arrow" size={17}/></button>})}</div>
    <div className="bottom-grid"><div className="panel"><div className="panel-head"><div><div className="eyebrow">QUICK ACCESS</div><h3>{t("দ্রুত কাজ","Quick actions")}</h3></div><Zap size={18}/></div><div className="quick-list"><button onClick={()=>navigate("map")}><MapPin/> {t("কাছের হাসপাতাল খুঁজুন","Find nearby hospitals")}<ArrowRight/></button><button onClick={()=>navigate("doctors")}><CalendarDays/>{t("ডাক্তারের অ্যাপয়েন্টমেন্ট","Doctor appointment")}<ArrowRight/></button><button onClick={()=>navigate("blood")}><Droplets/>{t("রক্তদাতা খুঁজুন","Find blood donors")}<ArrowRight/></button></div></div><div className="panel safety-panel"><div className="panel-head"><div><div className="eyebrow">SERVICE STATUS</div><h3>{t("তথ্যের নির্ভরযোগ্যতা","Data reliability")}</h3></div><ShieldCheck size={18}/></div><p>{t("OpenStreetMap-এর তথ্য তৃতীয় পক্ষের। বেড, ICU, অ্যাম্বুলেন্স ও ডাক্তার বুকিংয়ের লাইভ অবস্থা এখনো যাচাইকৃত সংযোগ ছাড়া দেখানো হয় না।","OpenStreetMap data is third-party. Bed, ICU, ambulance and appointment status are not presented as live without verified integrations.")}</p><span className="outline-label">PROTOTYPE · NOT FOR EMERGENCY RELIANCE</span></div></div>
  </>;
}
function Stat({icon:Icon,label,value,detail,tone}:{icon:typeof Activity;label:string;value:string;detail:string;tone:string}) {return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={18}/></div><div><small>{label}</small><strong>{value}</strong><span>{detail}</span></div></div>}

function EmergencyPage({t,emergencyNumber,countryName,location,onLocate,onRequest}:{t:(a:string,b:string)=>string;emergencyNumber:string;countryName:string;location:{lat:number;lon:number;label:string}|null;onLocate:()=>void;onRequest:(h:string,phone:string)=>void}) {
  return <><SectionTitle eyebrow="EMERGENCY RESPONSE" title={t("ইমার্জেন্সি সেন্টার","Emergency Center")} subtitle={t("জরুরি যোগাযোগ ও সহায়তার অনুরোধের জন্য এক জায়গার ইন্টারফেস।","A central interface for emergency contacts and assistance requests.")}/><div className="emergency-warning"><Siren size={24}/><div><b>{t("বাস্তব জরুরি অবস্থায়","For a real emergency")}</b><p>{t("এই ওয়েব প্রোটোটাইপ কোনো জরুরি সেবা dispatch করে না। নির্বাচিত দেশের জরুরি নম্বরে যোগাযোগ করুন।","Contact the emergency number configured for your selected country.")}</p></div><a href={`tel:${emergencyNumber}`} className="btn btn-danger"><Phone size={16}/>{emergencyNumber} {t("কল করুন","Call")}</a></div><div className="two-col"><div className="panel"><h3>{t("জরুরি সহায়তার অনুরোধ","Request assistance")}</h3><p className="muted">{t("লোকেশন ও যোগাযোগের নম্বর দিয়ে অনুরোধ সার্ভারে জমা দিন। এটি dispatch নিশ্চিত করে না।","Prepare a request with location. It will only be stored in this local demo list.")}</p><div className="location-box"><MapPin/><span>{location?.label||t("লোকেশন শেয়ার করা হয়নি","Location not shared")}</span><button className="btn btn-soft" onClick={onLocate}>{t("লোকেশন নিন","Get location")}</button></div><div className="notice-box"><Ambulance size={16}/> {t("অ্যাম্বুলেন্স অনুরোধ সার্ভারে রেকর্ড হবে; কোনো ড্রাইভারকে স্বয়ংক্রিয়ভাবে পাঠানো হবে না।","An ambulance request is recorded on the server; no driver is automatically dispatched.")}</div><label className="field-label">{t("যোগাযোগের ফোন নম্বর","Contact phone number")}</label><input id="emgPhone" className="field" type="tel" required placeholder="01XXXXXXXXX"/><label className="field-label">{t("হাসপাতাল / গন্তব্য (ঐচ্ছিক)","Hospital / destination (optional)")}</label><input id="emgHospital" className="field" placeholder="Hospital name"/><button className="btn btn-primary full" onClick={()=>{const p=(document.getElementById("emgPhone") as HTMLInputElement).value; if(!p.trim())return; onRequest((document.getElementById("emgHospital") as HTMLInputElement).value||"নিকটস্থ হাসপাতাল",p);}} > <Plus size={16}/>{t("অনুরোধ তৈরি করুন","Create request")}</button></div><div className="panel"><h3>{t("জরুরি যোগাযোগ","Emergency contacts")}</h3><div className="contact-row"><div className="contact-icon red"><Phone/></div><div><b>National Emergency Service</b><small>{countryName} · {emergencyNumber}</small></div><a href={`tel:${emergencyNumber}`}>{t("কল","Call")} <ArrowRight/></a></div><div className="contact-row"><div className="contact-icon teal"><LifeBuoy/></div><div><b>{t("স্থানীয় হাসপাতাল","Local hospital")}</b><small>{t("ম্যাপ থেকে যাচাইকৃত যোগাযোগ দেখুন","Check available contact details on the map")}</small></div><span className="muted">—</span></div><div className="contact-row"><div className="contact-icon purple"><Users/></div><div><b>{t("জরুরি ব্যক্তিগত যোগাযোগ","Personal emergency contact")}</b><small>{t("My Health-এ কনফিগারেশন আসবে","Configuration planned for My Health")}</small></div><span className="muted">—</span></div></div></div></>;
}

function MapPage({t,location,hospitals,busy,traffic,onLocate,onRefresh,onTraffic,onSelect}:{t:(a:string,b:string)=>string;location:{lat:number;lon:number;label:string}|null;hospitals:HospitalType[];busy:boolean;traffic:boolean;onLocate:()=>void;onRefresh:()=>void;onTraffic:()=>void;onSelect:(h:HospitalType)=>void}) {
  const center:[number,number]=location?[location.lat,location.lon]:[23.8103,90.4125];
  return <><SectionTitle eyebrow="GLOBAL LOCATION INTELLIGENCE" title={t("লাইভ লোকেশন ও ম্যাপ","Live Location & Map")} subtitle={t("আপনার অনুমতিতে অবস্থান এবং OpenStreetMap-এ তালিকাভুক্ত কাছের হাসপাতাল দেখুন।","View your location and nearby facilities listed in OpenStreetMap, with your permission.")} action={<button className="btn btn-primary" onClick={onLocate}><Navigation size={15}/>{t("আমার লোকেশন","My location")}</button>}/><div className="map-toolbar"><div className="location-status"><span className={location?"live-dot":"idle-dot"}/><b>{location?.label||t("ঢাকা ডিফল্ট ভিউ · লোকেশন অনুমতি অপেক্ষমাণ","Dhaka default view · awaiting location permission")}</b></div><div className="toolbar-actions"><button className="btn btn-soft" onClick={onRefresh} disabled={!location||busy}><Search size={14}/>{t("হাসপাতাল রিফ্রেশ","Refresh hospitals")}</button><button className={`btn ${traffic?"btn-danger":"btn-soft"}`} onClick={onTraffic}><Activity size={14}/>{traffic?t("Traffic Demo: On","Traffic demo: On"):t("Traffic Demo","Traffic demo")}</button></div></div><div className="map-frame"><MapContainer center={center} zoom={12} scrollWheelZoom className="leaflet-map"><MapRecenter center={center}/><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{location&&<Circle center={center} radius={100} pathOptions={{color:"#06b6d4"}}><Tooltip>{t("আপনার লোকেশন","Your location")}</Tooltip></Circle>}{hospitals.map(h=><Circle key={h.id} center={[h.lat,h.lon]} radius={80} pathOptions={{color:"#16a6a1",fillOpacity:.7}}><Tooltip>{h.name}</Tooltip></Circle>)}</MapContainer><div className="map-legend"><span><i className="legend-user"/> {t("আপনি","You")}</span><span><i className="legend-hospital"/> {t("হাসপাতাল / ক্লিনিক","Hospital / clinic")}</span></div></div><div className="panel" style={{marginTop:18}}><div className="eyebrow">BUILD 08 · GOOGLE MAPS</div><h3>{t("Google Maps Navigation","Google Maps Navigation")}</h3><p className="form-note">{t("Google Maps-এর জন্য API key প্রয়োজন। আপনার অবস্থান দেখাতে আগে লোকেশন অনুমতি দিন।","A Google Maps API key is required. Allow location access before displaying your position.")}</p>{import.meta.env.VITE_GOOGLE_MAPS_API_KEY ? <><div style={{height:340,borderRadius:14,overflow:"hidden",border:"1px solid var(--line)"}}><iframe title="MEDICARE Google Map" width="100%" height="100%" style={{border:0}} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen src={`https://www.google.com/maps/embed/v1/view?key=${encodeURIComponent(import.meta.env.VITE_GOOGLE_MAPS_API_KEY)}&center=${center[0]},${center[1]}&zoom=13&maptype=roadmap`}/></div><a className="btn btn-soft" style={{display:"inline-flex",marginTop:12}} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${center[0]},${center[1]}`}>{t("Google Maps-এ খুলুন","Open in Google Maps")}</a></> : <div className="empty-state" style={{padding:18}}><b>Google Maps API key not configured</b><p className="form-note">Set VITE_GOOGLE_MAPS_API_KEY in the project .env file, enable Maps Embed API, and restrict the key by website referrer and API.</p></div>}</div><div className="map-footnote"><span>{busy?"Searching…":`${hospitals.length} ${t("টি OpenStreetMap ফলাফল","OpenStreetMap results")}`}</span><span>{traffic?t("ট্রাফিক ডেমো চালু — বাস্তব ট্রাফিক নয়","Traffic demo enabled — not real traffic"):"OpenStreetMap · Public data"}</span></div><div className="section-subhead"><h3>{t("কাছের স্বাস্থ্যসেবা প্রতিষ্ঠান","Nearby healthcare facilities")}</h3><span>{t("তথ্য যাচাই করুন","Verify details independently")}</span></div><div className="facility-grid">{hospitals.slice(0,6).map(h=><FacilityCard key={h.id} h={h} onClick={()=>onSelect(h)}/>)}</div>{!hospitals.length&&<EmptyState text={t("লোকেশন শেয়ার করে হাসপাতাল খুঁজুন।","Share location to discover hospitals.")}/>}</>;
}
function MapRecenter({center}:{center:[number,number]}) { const map=useMap(); useEffect(()=>{map.setView(center,12);},[center[0],center[1],map]); return null; }
function FacilityCard({h,onClick}:{h:HospitalType;onClick:()=>void}) {return <button className="facility-card" onClick={onClick}><div className="facility-icon"><Hospital/></div><div className="facility-main"><b>{h.name}</b><small>{h.address}</small><span>{h.distanceKm} km · OpenStreetMap</span></div><ArrowRight/></button>}
function HospitalPage({t,hospitals,selected,onSelect,onLocate,busy}:{t:(a:string,b:string)=>string;hospitals:HospitalType[];selected:HospitalType|null;onSelect:(h:HospitalType|null)=>void;onLocate:()=>void;busy:boolean}) {
  return <><SectionTitle eyebrow="HEALTHCARE DIRECTORY" title={t("হাসপাতাল নেটওয়ার্ক","Hospital Network")} subtitle={t("OpenStreetMap-এ পাওয়া হাসপাতাল ও ক্লিনিকের ডিরেক্টরি। বেড ও ICU তথ্য যাচাইকৃত নয়।","Directory of hospitals and clinics found in OpenStreetMap. Bed and ICU information is not verified.")} action={<button className="btn btn-primary" onClick={onLocate}><MapPin size={15}/>{t("লোকেশন দিয়ে খুঁজুন","Search by location")}</button>}/>{selected&&<div className="panel selected-hospital"><button className="close-detail" onClick={()=>onSelect(null)}><X/></button><div className="eyebrow">FACILITY DETAILS</div><h2>{selected.name}</h2><p>{selected.address}</p><div className="detail-grid"><div><small>Distance</small><b>{selected.distanceKm} km</b></div><div><small>Bed / ICU</small><b className="not-verified">Not verified</b></div><div><small>Source</small><b>OpenStreetMap</b></div></div><div className="notice-box">এই তালিকা হাসপাতালের অংশীদার-যাচাইকৃত তথ্য নয়। জরুরি সেবা, বেড ও ICU availability সরাসরি হাসপাতাল থেকে নিশ্চিত করুন।</div><div className="inline-actions"><a className="btn btn-soft" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${selected.lat}&mlon=${selected.lon}#map=16/${selected.lat}/${selected.lon}`}>Open map <ArrowRight/></a>{selected.phone&&<a className="btn btn-primary" href={`tel:${selected.phone}`}><Phone/>Call listed number</a>}</div></div>}<div className="section-subhead"><h3>{t("হাসপাতাল ও ক্লিনিক","Hospitals & clinics")}</h3><span>{busy?"Loading…":`${hospitals.length} results`}</span></div><div className="facility-grid">{hospitals.map(h=><FacilityCard key={h.id} h={h} onClick={()=>onSelect(h)}/>)}</div>{!hospitals.length&&<EmptyState text={t("প্রথমে ম্যাপ পেজ থেকে লোকেশন শেয়ার করুন।","Share location from the map page first.")}/>}</>;
}
function DoctorPage({t,token,role,onNotice,doctors,filter,setFilter,selected,setSelected,onBook}:{t:(a:string,b:string)=>string;token:string;role:Role;onNotice:(v:string)=>void;doctors:typeof demoDoctors;filter:string;setFilter:(v:string)=>void;selected:typeof demoDoctors[number]|null;setSelected:(v:typeof demoDoctors[number]|null)=>void;onBook:(name:string,date:string,phone:string,mode:string)=>void}) {
  return <><SectionTitle eyebrow="DOCTOR NETWORK" title={t("ডাক্তার প্ল্যাটফর্ম","Doctor Platform")} subtitle={t("ডাক্তার ডিরেক্টরি ও অ্যাপয়েন্টমেন্ট রিকোয়েস্টের ইন্টারফেস। তালিকার ডাক্তাররা নমুনা ডেটা।","Doctor directory and appointment request interface. Listed doctors are sample data.")}/><div className="filter-row">{["All","Cardiology","Medicine","Orthopedics"].map(f=><button key={f} className={`filter-chip ${filter===f?"selected":""}`} onClick={()=>setFilter(f)}>{f==="All"?t("সব বিভাগ","All departments"):f}</button>)}</div><div className="doctor-grid">{doctors.map(d=><div className="doctor-card" key={d.id}><div className="doctor-avatar">{d.initials}</div><div className="doctor-info"><b>{d.name}</b><small>{d.qualification}</small><span>{d.department}</span></div><div className="doctor-bottom"><b>৳{d.fee}</b><button className="btn btn-primary btn-small" onClick={()=>setSelected(d)}>{t("রিকোয়েস্ট","Request")} <ArrowRight size={14}/></button></div></div>)}</div>{selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><div className="modal-card" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{t("অ্যাপয়েন্টমেন্ট রিকোয়েস্ট","Appointment request")}</h3><button className="icon-btn" onClick={()=>setSelected(null)}><X/></button></div><p className="muted">{selected.name} · {selected.department} · ৳{selected.fee}</p><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);onBook(String(f.get("name")),String(f.get("date")),String(f.get("phone")),String(f.get("mode")));}}><label className="field-label">{t("রোগীর নাম","Patient name")}</label><input className="field" name="name" required/><label className="field-label">{t("ফোন নম্বর","Phone number")}</label><input className="field" name="phone" type="tel" required/><label className="field-label">{t("তারিখ ও সময়","Date & time")}</label><input className="field" name="date" type="datetime-local" min={new Date(Date.now()+60_000).toISOString().slice(0,16)} required/><label className="field-label">{t("পরামর্শের ধরন","Consultation type")}</label><select className="field" name="mode"><option value="IN_PERSON">In-person visit</option><option value="ONLINE">Online consultation request</option></select><button className="btn btn-primary full" type="submit">{t("রিকোয়েস্ট জমা দিন","Submit request")}</button><small className="form-note">Online consultation is a request only. The verified provider must confirm and supply a secure meeting link.</small></form></div></div>}<ProviderApplication t={t} token={token} role={role} onNotice={onNotice}/><ProviderAppointmentDesk t={t} token={token} role={role} onNotice={onNotice}/><VerifiedProviderDirectory t={t} token={token} onNotice={onNotice}/></>;
}
function ProviderApplication({t,token,role,onNotice}:{t:(a:string,b:string)=>string;token:string;role:Role;onNotice:(v:string)=>void}) {
 const [status,setStatus]=useState<any>(null); const api=import.meta.env.VITE_API_URL||"http://localhost:4000";
 const load=async()=>{if(!token)return;try{const r=await fetch(`${api}/api/providers/me`,{headers:{Authorization:`Bearer ${token}`}});const d=await r.json();if(r.ok)setStatus(d.profile);}catch{}};
 useEffect(()=>{load();},[token]);
 const submit=async(f:FormData)=>{if(!token){onNotice("আবেদনের আগে লগইন করুন।");return;}const payload={type:String(f.get("type")),displayName:String(f.get("displayName")),specialty:String(f.get("specialty")||""),qualification:String(f.get("qualification")||""),registrationNumber:String(f.get("registrationNumber")),facilityAddress:String(f.get("facilityAddress")||""),phone:String(f.get("phone")||""),documents:[{type:String(f.get("docType")),documentUrl:String(f.get("documentUrl")),label:String(f.get("label")||"Supporting document")}]};try{const r=await fetch(`${api}/api/providers/apply`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||"SUBMISSION_FAILED");setStatus(d.profile);onNotice("যাচাইয়ের আবেদন জমা হয়েছে। অনুমোদন না পাওয়া পর্যন্ত Provider সুবিধা চালু হবে না।");}catch(e:any){onNotice(`Provider application: ${e.message}`);}};
 return <div className="panel" style={{marginTop:24}}><div className="eyebrow">PROVIDER ONBOARDING</div><h3>{t("ডাক্তার / হাসপাতাল যাচাইয়ের আবেদন","Doctor / Hospital verification application")}</h3>{status&&<div className="notice-box">Application status: <b>{status.verificationStatus}</b>{status.reviewNote?` · ${status.reviewNote}`:""}</div>}<p className="muted">{t("শুধু অনুমোদিত পেশাজীবী বা প্রতিষ্ঠানের প্রতিনিধিরা আবেদন করবেন। ডকুমেন্ট URL HTTPS হতে হবে; লিংক জমা দিলেই যাচাই সম্পন্ন হয় না।","Only eligible professionals or authorized facility representatives should apply. Document URLs must use HTTPS; submission does not itself verify a credential.")}</p><form className="two-col" onSubmit={e=>{e.preventDefault();submit(new FormData(e.currentTarget));}}><label className="field-label">Provider type<select className="field" name="type"><option value="DOCTOR">Doctor</option><option value="HOSPITAL">Hospital / Clinic</option></select></label><label className="field-label">Display name<input className="field" name="displayName" required maxLength={160}/></label><label className="field-label">Specialty / Department<input className="field" name="specialty" maxLength={120}/></label><label className="field-label">Qualification<input className="field" name="qualification" maxLength={180}/></label><label className="field-label">Registration / License number<input className="field" name="registrationNumber" required maxLength={100}/></label><label className="field-label">Facility address<input className="field" name="facilityAddress" maxLength={250}/></label><label className="field-label">Contact phone<input className="field" name="phone" type="tel"/></label><label className="field-label">Document type<select className="field" name="docType"><option value="PROFESSIONAL_LICENSE">Professional license</option><option value="MEDICAL_REGISTRATION">Medical registration</option><option value="BUSINESS_REGISTRATION">Business registration</option><option value="FACILITY_LICENSE">Facility license</option><option value="IDENTITY">Identity document</option><option value="OTHER">Other</option></select></label><label className="field-label">Secure document URL<input className="field" name="documentUrl" type="url" placeholder="https://..." required/></label><label className="field-label">Document label<input className="field" name="label" maxLength={100}/></label><button className="btn btn-primary" type="submit">Submit for verification</button></form></div>;
}
function ProviderAppointmentDesk({t,token,role,onNotice}:{t:(a:string,b:string)=>string;token:string;role:Role;onNotice:(v:string)=>void}) {
 const [items,setItems]=useState<any[]>([]);const [loading,setLoading]=useState(false);const api=import.meta.env.VITE_API_URL||"http://localhost:4000";
 const load=async()=>{if(!token||!['Doctor','Hospital'].includes(role))return;setLoading(true);try{const r=await fetch(`${api}/api/providers/appointments`,{headers:{Authorization:`Bearer ${token}`}});const d=await r.json();if(!r.ok)throw new Error(d.error||"LOAD_FAILED");setItems(d.appointments||[]);}catch(e:any){if(e.message!=='VERIFIED_PROVIDER_REQUIRED')onNotice(`Provider appointments: ${e.message}`);}finally{setLoading(false);}};
 useEffect(()=>{load();},[token,role]);
 const decide=async(id:string,status:string,online:boolean)=>{try{const meetingUrl=status==="CONFIRMED"&&online?window.prompt("Paste your secure HTTPS teleconsultation meeting URL:")||"":undefined;if(status==="CONFIRMED"&&online&&!meetingUrl){onNotice("Online appointment confirmation cancelled: meeting URL was not provided.");return;}if(meetingUrl&&!meetingUrl.startsWith("https://")){onNotice("Meeting URL must start with https://");return;}const r=await fetch(`${api}/api/providers/appointments/${id}/decision`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({status,...(meetingUrl?{meetingUrl}:{})})});const d=await r.json();if(!r.ok)throw new Error(d.error||"UPDATE_FAILED");onNotice(`Appointment ${status.toLowerCase()}.`);load();}catch(e:any){onNotice(e.message);}};
 if(!['Doctor','Hospital'].includes(role))return null;
 return <div className="panel" style={{marginTop:20}}><div className="panel-head"><div><div className="eyebrow">PROVIDER WORKSPACE</div><h3>Assigned appointment requests</h3></div><button className="btn btn-soft" onClick={load} disabled={loading}>Refresh</button></div>{items.map(a=><div className="admin-user-row" key={a.id}><div><b>{a.patientName}</b><small>{a.doctorName} · {new Date(a.appointmentDate).toLocaleString()}</small><span className="admin-user-meta">{a.status} · {a.consultationMode||"IN_PERSON"}</span>{a.meetingUrl&&<small><a href={a.meetingUrl} target="_blank" rel="noreferrer">Open consultation room</a></small>}</div>{a.status==='REQUESTED'&&<div className="inline-actions"><button className="btn btn-primary btn-small" onClick={()=>decide(a.id,'CONFIRMED',a.consultationMode==='ONLINE')}>Confirm</button><button className="btn btn-soft btn-small" onClick={()=>decide(a.id,'CANCELLED',false)}>Decline</button></div>}</div>)}{!items.length&&<EmptyState text="No assigned requests. Only verified providers can access their assigned appointments."/>}</div>;
}

function VerifiedProviderDirectory({t,token,onNotice}:{t:(a:string,b:string)=>string;token:string;onNotice:(v:string)=>void}) {
 const [providers,setProviders]=useState<any[]>([]);
  const [operatorApplicants,setOperatorApplicants]=useState<any[]>([]);
  const [dispatchQueue,setDispatchQueue]=useState<any>({requests:[],operators:[]});
  const [assignmentChoice,setAssignmentChoice]=useState<Record<string,string>>({});const [busy,setBusy]=useState(false);const api=import.meta.env.VITE_API_URL||"http://localhost:4000";
 useEffect(()=>{if(!token){setProviders([]);return;}let live=true;setBusy(true);fetch(`${api}/api/providers/directory?type=DOCTOR`,{headers:{Authorization:`Bearer ${token}`}}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"DIRECTORY_FAILED");if(live)setProviders(d.providers||[]);}).catch(()=>{}).finally(()=>setBusy(false));return()=>{live=false;};},[token]);
 const book=async(provider:any,f:FormData)=>{try{const date=String(f.get("date"));await fetch(`${api}/api/community/appointments`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({patientName:String(f.get("name")),phone:String(f.get("phone")),doctorName:provider.displayName,department:provider.specialty||"General",providerId:provider.id,appointmentDate:new Date(date).toISOString(),consultationMode:String(f.get("mode")||"IN_PERSON")})}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"BOOKING_FAILED");});onNotice("Verified provider-এর কাছে appointment request পাঠানো হয়েছে; provider confirm না করা পর্যন্ত booking নিশ্চিত নয়।");}catch(e:any){onNotice(e.message);}};
 return <div className="panel" style={{marginTop:20}}><div className="eyebrow">VERIFIED PROVIDER DIRECTORY</div><h3>{t("যাচাইকৃত ডাক্তার","Verified doctors")}</h3>{busy&&<p>Loading verified providers…</p>}{providers.map(p=><div className="admin-user-row" key={p.id}><div><b>{p.displayName} <span className="verified-pill">Verified</span></b><small>{p.qualification} · {p.specialty}</small></div><form className="inline-actions" onSubmit={e=>{e.preventDefault();book(p,new FormData(e.currentTarget));}}><input className="field" name="name" placeholder="Patient name" required/><input className="field" name="phone" placeholder="Phone" required/><input className="field" name="date" type="datetime-local" min={new Date(Date.now()+60_000).toISOString().slice(0,16)} required/><select className="field" name="mode"><option value="IN_PERSON">In-person</option><option value="ONLINE">Online</option></select><button className="btn btn-primary btn-small">Request</button></form></div>)}{!busy&&!providers.length&&<EmptyState text="No approved doctors are listed yet. Directory entries appear only after administrator verification."/>}</div>;
}

function BloodPage({t,donors,seekers,onDonor,onSeeker}:{t:(a:string,b:string)=>string;donors:typeof demoDonors;seekers:{name:string;bloodGroup:string;location:string;phone:string}[];onDonor:(d:typeof demoDonors[number])=>void;onSeeker:(s:{name:string;bloodGroup:string;location:string;phone:string})=>void}) {
  const [mode,setMode]=useState<"donor"|"seeker">("donor");
  return <><SectionTitle eyebrow="BLOOD DONATION NETWORK" title={t("ব্লাড ব্যাংক","Blood Donation Network")} subtitle={t("রক্তদাতা ও রক্তের অনুরোধের লোকাল প্রোটোটাইপ ডিরেক্টরি।","Local prototype directory for donors and blood requests.")} action={<div className="inline-actions"><button className={`btn ${mode==="donor"?"btn-primary":"btn-soft"}`} onClick={()=>setMode("donor")}>Donor</button><button className={`btn ${mode==="seeker"?"btn-danger":"btn-soft"}`} onClick={()=>setMode("seeker")}>Blood request</button></div>}/><div className="two-col"><div className="panel"><h3>{mode==="donor"?t("ডোনার নিবন্ধন","Donor registration"):t("রক্তের আবেদন","Blood request")}</h3><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const item={name:String(f.get("name")),bloodGroup:String(f.get("group")),location:String(f.get("location")),phone:String(f.get("phone"))};if(mode==="donor")onDonor({...item,lastDonationDate:String(f.get("last")||"")});else onSeeker(item);e.currentTarget.reset();}}><label className="field-label">{t("পূর্ণ নাম","Full name")}</label><input className="field" name="name" required/><label className="field-label">{t("ব্লাড গ্রুপ","Blood group")}</label><select className="field" name="group">{["A+","A-","B+","B-","O+","O-","AB+","AB-"].map(x=><option key={x}>{x}</option>)}</select><label className="field-label">{t("মোবাইল নম্বর","Phone number")}</label><input className="field" name="phone" type="tel" required/><label className="field-label">{t("এলাকা","Area")}</label><input className="field" name="location" required/><label className="consent-row"><input type="checkbox" name="contactConsent" required/> {t("আমি সম্মতি দিচ্ছি—আমার ফোন নম্বর লগইন করা সদস্যদের সঙ্গে যোগাযোগের জন্য শেয়ার হবে।","I consent to share my phone number with signed-in members for contact.")}</label>{mode==="donor"&&<><label className="field-label">{t("সর্বশেষ রক্তদানের তারিখ","Last donation date")}</label><input className="field" name="last" type="date"/></>}<button className="btn btn-primary full" type="submit"><Plus size={15}/>{t("জমা দিন","Submit")}</button><small className="form-note">Server-stored entry. User-submitted phone numbers are unverified; confirm details independently.</small></form></div><div className="panel"><h3>{t("ডোনার ডিরেক্টরি","Donor directory")}</h3>{donors.map((d,i)=><div className="contact-row" key={i}><div className="blood-type">{d.bloodGroup}</div><div><b>{d.name}</b><small>{d.location} · {d.lastDonationDate||"Date not supplied"}</small></div><a href={`tel:${d.phone}`}><Phone size={15}/></a><span className="muted">Unverified</span></div>)}<h3 className="subsection-title">{t("রক্তের অনুরোধ","Blood requests")}</h3>{seekers.map((s,i)=><div className="contact-row" key={i}><div className="blood-type">{s.bloodGroup}</div><div><b>{s.name}</b><small>{s.location}</small></div><a href={`tel:${s.phone}`}><Phone size={15}/></a></div>)}{!seekers.length&&<EmptyState text={t("এখনো কোনো অনুরোধ নেই।","No requests yet.")}/>}</div></div></>;
}
function AmbulancePage({t,token,role,onNotice,requests,onRequest}:{t:(a:string,b:string)=>string;token:string;role:Role;onNotice:(v:string)=>void;requests:{patient:string;pickup:string;hospital:string;status:string}[];onRequest:(r:{patient:string;pickup:string;hospital:string;status:string;phone:string})=>void}) {
  return <><SectionTitle eyebrow="AMBULANCE & DISPATCH" title={t("অ্যাম্বুলেন্স পোর্টাল","Ambulance Portal")} subtitle={t("অ্যাম্বুলেন্স অনুরোধ ও অপারেটর ড্যাশবোর্ডের ভিত্তি। বাস্তব dispatch সংযুক্ত নয়।","Foundation for ambulance requests and operator dashboard. Real dispatch is not connected.")}/><div className="emergency-warning"><Ambulance/><div><b>{t("বাস্তব dispatch চালু নয়","Live dispatch is not active")}</b><p>{t("এই পেজে অনুরোধ যোগ হলেও কোনো ড্রাইভার বা অ্যাম্বুলেন্সে পাঠানো হয় না।","Requests added here are not sent to any driver or ambulance.")}</p></div></div><div className="two-col"><div className="panel"><h3>{t("নতুন অ্যাম্বুলেন্স অনুরোধ","New ambulance request")}</h3><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);onRequest({patient:String(f.get("patient")),phone:String(f.get("phone")),pickup:String(f.get("pickup")),hospital:String(f.get("hospital")),status:"RECEIVED"});e.currentTarget.reset();}}><label className="field-label">Patient name</label><input className="field" name="patient" required/><label className="field-label">Contact phone</label><input className="field" name="phone" type="tel" required/><label className="field-label">Pickup location</label><input className="field" name="pickup" required/><label className="field-label">Destination hospital</label><input className="field" name="hospital" required/><button className="btn btn-primary full">Submit request</button></form></div><div className="panel"><h3>{t("ড্রাইভার ড্যাশবোর্ড","Driver dashboard")}</h3>{requests.map((r,i)=><div className="request-card" key={i}><div><b>{r.patient}</b><small>{r.pickup} → {r.hospital}</small><span className="pending-tag">{r.status}</span></div><Phone size={17}/></div>)}{!requests.length&&<EmptyState text="No requests recorded for this account yet."/>}</div></div><AmbulanceTrackingPanel token={token} onNotice={onNotice}/><OperatorApplication token={token} onNotice={onNotice}/><OperatorRequestDesk token={token} role={role} onNotice={onNotice}/></>;
}

function AmbulanceTrackingPanel({token,onNotice}:{token:string;onNotice:(v:string)=>void}) {
 const [requestId,setRequestId]=useState("");const [tracking,setTracking]=useState<any>(null);const api=import.meta.env.VITE_API_URL||"http://localhost:4000";
 const refresh=async()=>{if(!requestId.trim())return;try{const r=await fetch(`${api}/api/tracking/requests/${encodeURIComponent(requestId.trim())}/tracking`,{headers:{Authorization:`Bearer ${token}`}});const d=await r.json();if(!r.ok)throw new Error(d.error||"TRACKING_UNAVAILABLE");setTracking(d);}catch(e:any){setTracking(null);onNotice(e.message);}};
 useEffect(()=>{if(!requestId||!token)return;const timer=window.setInterval(()=>{fetch(`${api}/api/tracking/requests/${encodeURIComponent(requestId.trim())}/tracking`,{headers:{Authorization:`Bearer ${token}`}}).then(r=>r.ok?r.json():null).then(d=>{if(d)setTracking(d);}).catch(()=>{});},15000);return()=>window.clearInterval(timer);},[requestId,token]);
 const latest=tracking?.locations?.[tracking.locations.length-1];
 return <div className="panel" style={{marginTop:20}}><div className="eyebrow">REQUESTER TRACKING · BUILD 05</div><h3>Ambulance location updates</h3><p className="form-note">Enter your request ID to view the latest operator-shared GPS point.</p><div className="inline-actions"><input className="field" value={requestId} onChange={e=>setRequestId(e.target.value)} placeholder="Ambulance Request ID"/><button className="btn btn-primary btn-small" onClick={refresh} disabled={!token||!requestId.trim()}>Track</button></div>{tracking&&<div className="request-card" style={{marginTop:12}}><div><b>{tracking.request.status}</b><small>{tracking.request.pickupAddress} → {tracking.request.destinationHospital}</small><small>{tracking.request.operator?`${tracking.request.operator.companyName} · ${tracking.request.operator.vehicleRegistration}`:"Operator details unavailable"}</small>{latest?<small>Latest GPS: {latest.latitude.toFixed(5)}, {latest.longitude.toFixed(5)} · {new Date(latest.recordedAt).toLocaleString()}</small>:<small>No GPS update received yet.</small>}</div></div>}{latest&&<a href={`https://www.openstreetmap.org/?mlat=${latest.latitude}&mlon=${latest.longitude}#map=16/${latest.latitude}/${latest.longitude}`} target="_blank" rel="noreferrer">Open latest location in OpenStreetMap</a>}<small className="form-note">Updates are manual and intermittent, not continuous live tracking. Location may be delayed or inaccurate.</small></div>;
}

function OperatorApplication({token,onNotice}:{token:string;onNotice:(v:string)=>void}) {
 const [profile,setProfile]=useState<any>(null);const api=import.meta.env.VITE_API_URL||"http://localhost:4000";
 useEffect(()=>{if(!token)return;fetch(`${api}/api/operators/me`,{headers:{Authorization:`Bearer ${token}`}}).then(r=>r.json()).then(d=>setProfile(d.profile)).catch(()=>{});},[token]);
 const submit=async(f:FormData)=>{if(!token){onNotice("Operator application-এর আগে লগইন করুন।");return;}const payload={operatorName:String(f.get("operatorName")),companyName:String(f.get("companyName")),licenseNumber:String(f.get("licenseNumber")),vehicleRegistration:String(f.get("vehicleRegistration")),vehicleType:String(f.get("vehicleType")),phone:String(f.get("phone")),documents:[{type:"BUSINESS_REGISTRATION",documentUrl:String(f.get("documentUrl")),label:"Operator/company registration document"}]};try{const r=await fetch(`${api}/api/operators/apply`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||"SUBMISSION_FAILED");setProfile(d.profile);onNotice("Operator verification আবেদন জমা হয়েছে। অনুমোদন ছাড়া request assignment পাওয়া যাবে না।");}catch(e:any){onNotice(`Operator application: ${e.message}`);}};
 return <div className="panel" style={{marginTop:20}}><div className="eyebrow">AMBULANCE OPERATOR ONBOARDING</div><h3>Ambulance operator verification</h3>{profile&&<div className="notice-box">Verification status: <b>{profile.verificationStatus}</b>{profile.reviewNote?` · ${profile.reviewNote}`:""}</div>}<p className="muted">শুধু বৈধ লাইসেন্সধারী অ্যাম্বুলেন্স অপারেটর/প্রতিষ্ঠান আবেদন করবেন। HTTPS document reference জমা দিতে হবে; Admin-কে মূল লাইসেন্স যাচাই করতে হবে।</p><form className="two-col" onSubmit={e=>{e.preventDefault();submit(new FormData(e.currentTarget));}}><label className="field-label">Operator name<input className="field" name="operatorName" required/></label><label className="field-label">Company name<input className="field" name="companyName" required/></label><label className="field-label">Operating license number<input className="field" name="licenseNumber" required/></label><label className="field-label">Vehicle registration<input className="field" name="vehicleRegistration" required/></label><label className="field-label">Vehicle type<input className="field" name="vehicleType" placeholder="Basic / Advanced / ICU" required/></label><label className="field-label">Contact phone<input className="field" name="phone" type="tel" required/></label><label className="field-label">HTTPS license / registration URL<input className="field" name="documentUrl" type="url" placeholder="https://..." required/></label><button className="btn btn-primary">Submit operator application</button></form></div>;
}
function OperatorRequestDesk({token,role,onNotice}:{token:string;role:Role;onNotice:(v:string)=>void}) {
 const [items,setItems]=useState<any[]>([]);const [gpsSharing,setGpsSharing]=useState<string|null>(null);const gpsWatchRef=useRef<number|null>(null);const api=import.meta.env.VITE_API_URL||"http://localhost:4000";
 const load=async()=>{if(!token||role!=="Ambulance Operator")return;try{const r=await fetch(`${api}/api/operators/requests`,{headers:{Authorization:`Bearer ${token}`}});const d=await r.json();if(r.ok)setItems(d.requests||[]);}catch{}};
 useEffect(()=>{load();},[token,role]);
 const update=async(id:string,status:string)=>{try{const r=await fetch(`${api}/api/operators/requests/${id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({status})});const d=await r.json();if(!r.ok)throw new Error(d.error||"UPDATE_FAILED");onNotice(`Request status updated: ${status}`);load();}catch(e:any){onNotice(e.message);}};
 const stopGps=()=>{if(gpsWatchRef.current!==null){navigator.geolocation.clearWatch(gpsWatchRef.current);gpsWatchRef.current=null;}setGpsSharing(null);onNotice("Live GPS sharing stopped.");};
 const shareLocation=(id:string)=>{if(gpsSharing===id){stopGps();return;}if(gpsWatchRef.current!==null)navigator.geolocation.clearWatch(gpsWatchRef.current);if(!navigator.geolocation){onNotice("GPS is unavailable in this browser.");return;}setGpsSharing(id);let lastSentAt=0;gpsWatchRef.current=navigator.geolocation.watchPosition(async(pos)=>{if(Date.now()-lastSentAt<10000)return;lastSentAt=Date.now();try{const r=await fetch(`${api}/api/tracking/requests/${id}/location`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({latitude:pos.coords.latitude,longitude:pos.coords.longitude,accuracyM:pos.coords.accuracy})});const d=await r.json();if(!r.ok)throw new Error(d.error||"LOCATION_UPDATE_FAILED");onNotice("GPS location updated for assigned request.");}catch(e:any){onNotice(e.message);stopGps();}},()=>{onNotice("Allow location permission and enable GPS.");stopGps();},{enableHighAccuracy:true,timeout:15000,maximumAge:5000});};
 useEffect(()=>()=>{if(gpsWatchRef.current!==null)navigator.geolocation?.clearWatch(gpsWatchRef.current);},[]);
 if(role!=="Ambulance Operator")return null;
 return <div className="panel" style={{marginTop:20}}><div className="eyebrow">ASSIGNED OPERATIONS · BUILD 05</div><h3>Assigned ambulance requests</h3>{items.map(x=><div className="admin-user-row" key={x.id}><div><b>{x.patientName}</b><small>{x.pickupAddress} → {x.destinationHospital} · {x.phone}</small><span className="admin-user-meta">{x.status}</span></div><div className="inline-actions">{x.status==="RECEIVED"&&<button className="btn btn-primary btn-small" onClick={()=>update(x.id,"ACCEPTED")}>Accept</button>}{x.status==="ACCEPTED"&&<button className="btn btn-primary btn-small" onClick={()=>update(x.id,"EN_ROUTE")}>En route</button>}{["ACCEPTED","EN_ROUTE"].includes(x.status)&&<button className="btn btn-soft btn-small" onClick={()=>shareLocation(x.id)}>{gpsSharing===x.id?"Stop Live GPS":"Start Live GPS"}</button>}{x.status==="EN_ROUTE"&&<button className="btn btn-primary btn-small" onClick={()=>update(x.id,"COMPLETED")}>Complete</button>}</div></div>)}{!items.length&&<EmptyState text="No ambulance requests have been assigned to this verified operator."/>}<small className="form-note">Live GPS is shared only while the verified operator explicitly starts it and grants browser permission. Press Stop Live GPS to end sharing. Keep this page open; browser/device settings may pause updates.</small></div>;
}

function ChatPage({t,messages,text,setText,onSend}:{t:(a:string,b:string)=>string;messages:{sender:string;text:string;time:string}[];text:string;setText:(v:string)=>void;onSend:()=>void}) {
  return <><SectionTitle eyebrow="EMERGENCY COMMUNICATION" title={t("কমিউনিটি চ্যাট রুম","Community Chat Room")} subtitle={t("লগইন করা সদস্যদের জন্য সাধারণ চ্যাট। এটি জরুরি সেবা নয় এবং মনিটর করা হয় না।","Authenticated community chat. This is not an emergency service and is not monitored.")}/><div className="chat-shell"><div className="chat-head"><div className="contact-icon red"><MessageCircle/></div><div><b>MEDICARE Support Room</b><small>Shared authenticated chat · not monitored for emergencies</small></div><span className="offline-tag">POLLING</span></div><div className="chat-body">{messages.map((m,i)=><div className={`chat-bubble ${m.sender==="Guest"?"mine":""}`} key={i}><small>{m.sender} · {m.time}</small><p>{m.text}</p></div>)}</div><form className="chat-compose" onSubmit={e=>{e.preventDefault();onSend();}}><input value={text} onChange={e=>setText(e.target.value)} placeholder={t("বার্তা লিখুন...","Write a message...")}/><button className="btn btn-primary"><ArrowRight/></button></form></div></>;
}
function AIPage({t,prompt,setPrompt,messages,onSend,busy}:{t:(a:string,b:string)=>string;prompt:string;setPrompt:(v:string)=>void;messages:{role:string;text:string}[];onSend:()=>void;busy:boolean}) {
  return <><SectionTitle eyebrow="AI HEALTH INTELLIGENCE" title={t("AI হেলথ অ্যাসিস্ট্যান্ট","AI Health Assistant")} subtitle={t("বাংলা ও ইংরেজিতে সাধারণ স্বাস্থ্যতথ্য ও স্বাস্থ্যশিক্ষা বুঝতে সহায়তা করে।","General health information and education in Bangla and English.")}/><div className="ai-disclaimer"><ShieldCheck/><span>{t("এটি স্বাস্থ্যশিক্ষার সহায়ক, রোগ নির্ণয় বা প্রেসক্রিপশনের বিকল্প নয়। জরুরি অবস্থায় চ্যাটের অপেক্ষা না করে স্থানীয় জরুরি চিকিৎসাসেবা নিন। ব্যক্তিগত পরিচয় বা গোপন তথ্য লিখবেন না।","For health education only—not diagnosis or prescriptions. In an emergency, seek local emergency care rather than waiting for chat. Do not enter identifying or confidential information.")}</span></div><div className="ai-shell"><div className="ai-heading"><div className="ai-avatar"><Bot/></div><div><b>MEDICARE AI</b><small>Health education assistant · Secure server API</small></div><span className="pending-tag">BUILD 06</span></div><div className="ai-messages">{messages.map((m,i)=><div className={`ai-message ${m.role}`} key={i}><small>{m.role==="user"?t("আপনি","You"):"MEDICARE AI"}</small><p>{m.text}</p></div>)}{busy&&<div className="ai-message assistant"><small>MEDICARE AI</small><p>{t("উত্তর তৈরি হচ্ছে...","Preparing an answer...")}</p></div>}</div><form className="chat-compose" onSubmit={e=>{e.preventDefault();onSend();}}><input value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={1600} disabled={busy} placeholder={t("স্বাস্থ্যবিষয়ক সাধারণ প্রশ্ন লিখুন...","Ask a general health information question...")}/><button className="btn btn-primary" disabled={busy||!prompt.trim()} aria-label={t("পাঠান","Send")}><ArrowRight/></button></form></div></>;
}
function HealthPage({t}:{t:(a:string,b:string)=>string}) {
  return <><SectionTitle eyebrow="PERSONAL HEALTH SPACE" title={t("আমার স্বাস্থ্য","My Health")} subtitle={t("ডিজিটাল মেডিকেল আইডি, রিপোর্ট ও রিমাইন্ডারের ভিত্তি।","Foundation for digital medical ID, reports and reminders.")}/><div className="notice-box"><ShieldCheck/> {t("এই prototype-এ কোনো বাস্তব স্বাস্থ্যতথ্য আপলোড করবেন না। Secure backend ও access control যুক্ত না হওয়া পর্যন্ত এই মডিউলটি কেবল UI।","Do not upload real health information in this prototype. This module is UI-only until secure backend and access controls are implemented.")}</div><div className="module-grid health-grid"><div className="panel"><FileHeart/><h3>Digital Medical ID</h3><p>Personal details and emergency contacts — planned</p></div><div className="panel"><Activity/><h3>Health Timeline</h3><p>Health history timeline — planned</p></div><div className="panel"><Bell/><h3>Medicine Reminder</h3><p>Clinician-provided schedule reminders — planned</p></div><div className="panel"><FileHeart/><h3>Medical Report Vault</h3><p>Private encrypted document storage — planned</p></div></div></>;
}
function AdminPage({t,role,token,onNotice}:{t:(a:string,b:string)=>string;role:Role;token:string;onNotice:(v:string)=>void}) {
  const [users,setUsers]=useState<{id:string;name:string;email:string;role:string;status:string}[]>([]);
  const [providers,setProviders]=useState<any[]>([]);
  const [operatorApplicants,setOperatorApplicants]=useState<any[]>([]);
  const [dispatchQueue,setDispatchQueue]=useState<any>({requests:[],operators:[]});
  const [assignmentChoice,setAssignmentChoice]=useState<Record<string,string>>({});
  const [loading,setLoading]=useState(false);
  const api=import.meta.env.VITE_API_URL||"http://localhost:4000";
  const loadUsers=async()=>{if(role!=="Admin"||!token)return;setLoading(true);try{const r=await fetch(`${api}/api/admin/users?limit=50`,{headers:{Authorization:`Bearer ${token}`}});const d=await r.json();if(!r.ok)throw new Error(d.error||"Admin request failed");setUsers(d.items||[]);const pr=await fetch(`${api}/api/admin/providers?status=PENDING`,{headers:{Authorization:`Bearer ${token}`}});const pd=await pr.json();if(pr.ok)setProviders(pd.providers||[]);const or=await fetch(`${api}/api/admin/operators?status=PENDING`,{headers:{Authorization:`Bearer ${token}`}});const od=await or.json();if(or.ok)setOperatorApplicants(od.operators||[]);const qr=await fetch(`${api}/api/admin/ambulance/requests`,{headers:{Authorization:`Bearer ${token}`}});const qd=await qr.json();if(qr.ok)setDispatchQueue(qd);}catch(e:any){onNotice(`Admin API: ${e.message}`);}finally{setLoading(false);}};
  useEffect(()=>{loadUsers();},[role,token]);
  const updateRole=async(id:string,newRole:string)=>{try{const r=await fetch(`${api}/api/admin/users/${id}/role`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({role:newRole})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Role update failed");onNotice("User role updated.");loadUsers();}catch(e:any){onNotice(e.message);}};
  const updateStatus=async(id:string,status:string)=>{try{const r=await fetch(`${api}/api/admin/users/${id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({status})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Status update failed");onNotice("Account status updated.");loadUsers();}catch(e:any){onNotice(e.message);}};
  const reviewProvider=async(id:string,decision:"APPROVED"|"REJECTED")=>{try{const r=await fetch(`${api}/api/admin/providers/${id}/review`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({decision,reviewNote:decision==="REJECTED"?"Please review the submitted credentials and reapply with valid documentation.":"Credentials reviewed by platform administrator."})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Review failed");onNotice(`Provider ${decision.toLowerCase()}.`);loadUsers();}catch(e:any){onNotice(e.message);}};
  const reviewOperator=async(id:string,decision:"APPROVED"|"REJECTED")=>{try{const r=await fetch(`${api}/api/admin/operators/${id}/review`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({decision,reviewNote:decision==="REJECTED"?"Please submit valid operating and vehicle credentials.":"Credentials reviewed by platform administrator."})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Review failed");onNotice(`Operator ${decision.toLowerCase()}.`);loadUsers();}catch(e:any){onNotice(e.message);}};
  const assignOperator=async(requestId:string)=>{const operatorProfileId=assignmentChoice[requestId];if(!operatorProfileId){onNotice("Select a verified operator first.");return;}try{const r=await fetch(`${api}/api/admin/ambulance/requests/${requestId}/assign`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({operatorProfileId})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Assignment failed");onNotice("Request assigned to verified operator. This is an in-app assignment, not live dispatch.");loadUsers();}catch(e:any){onNotice(e.message);}};
  return <><SectionTitle eyebrow="PLATFORM MANAGEMENT" title={t("অ্যাডমিন কন্ট্রোল সেন্টার","Admin Control Center")} subtitle={t("ব্যবহারকারী ও প্ল্যাটফর্ম পরিচালনা। সার্ভার-সাইড Admin অনুমতি প্রয়োজন।","User and platform management. Server-side Admin permission required.")}/>{role!=="Admin"?<div className="emergency-warning"><ShieldCheck/><div><b>Admin permission required</b><p>এই অ্যাকাউন্টে Admin অনুমতি নেই। UI পরিবর্তন করে অনুমতি পাওয়া যাবে না।</p></div></div>:<><div className="panel admin-users-panel"><div className="panel-head"><div><div className="eyebrow">SERVER-MANAGED ACCOUNTS</div><h3>User Management · {users.length}</h3></div><button className="btn btn-soft" onClick={loadUsers} disabled={loading}>{loading?"Loading…":"Refresh"}</button></div><div className="admin-user-list">{users.map(u=><div className="admin-user-row" key={u.id}><div><b>{u.name}</b><small>{u.email}</small><span className="admin-user-meta">{u.status}</span></div><select aria-label={`Role for ${u.email}`} value={u.role} onChange={e=>updateRole(u.id,e.target.value)}>{["PATIENT","DOCTOR","HOSPITAL","AMBULANCE_OPERATOR","ADMIN"].map(r=><option key={r}>{r}</option>)}</select><button className="btn btn-soft btn-small" onClick={()=>updateStatus(u.id,u.status==="ACTIVE"?"SUSPENDED":"ACTIVE")}>{u.status==="ACTIVE"?"Suspend":"Activate"}</button></div>)}{!loading&&!users.length&&<EmptyState text="No accounts found or the API is unavailable."/>}</div><div className="panel admin-users-panel" style={{marginTop:18}}><div className="panel-head"><div><div className="eyebrow">CREDENTIAL REVIEW QUEUE</div><h3>Pending provider applications · {providers.length}</h3></div><button className="btn btn-soft" onClick={loadUsers}>Refresh</button></div>{providers.map(p=><div className="admin-user-row" key={p.id}><div><b>{p.displayName} · {p.type}</b><small>{p.user?.name} · {p.user?.email}</small><span className="admin-user-meta">Registration: {p.registrationNumber}</span>{p.documents?.map((d:any)=><small key={d.id}>{d.type} · <a href={d.documentUrl} target="_blank" rel="noreferrer">Open submitted document</a></small>)}</div><div className="inline-actions"><button className="btn btn-primary btn-small" onClick={()=>reviewProvider(p.id,"APPROVED")}>Approve</button><button className="btn btn-soft btn-small" onClick={()=>reviewProvider(p.id,"REJECTED")}>Reject</button></div></div>)}{!providers.length&&<EmptyState text="No pending provider applications."/>}<small className="form-note">Review submitted documents against the relevant licensing authority before approval. The platform does not independently validate external document URLs.</small></div><div className="panel admin-users-panel" style={{marginTop:18}}><div className="eyebrow">AMBULANCE OPERATOR CREDENTIAL REVIEW</div><h3>Pending operator applications · {operatorApplicants.length}</h3>{operatorApplicants.map(o=><div className="admin-user-row" key={o.id}><div><b>{o.companyName} · {o.operatorName}</b><small>{o.user?.name} · {o.user?.email}</small><span className="admin-user-meta">License: {o.licenseNumber} · Vehicle: {o.vehicleRegistration} ({o.vehicleType})</span>{o.documents?.map((d:any)=><small key={d.id}>{d.type} · <a href={d.documentUrl} target="_blank" rel="noreferrer">Open document</a></small>)}</div><div className="inline-actions"><button className="btn btn-primary btn-small" onClick={()=>reviewOperator(o.id,"APPROVED")}>Approve</button><button className="btn btn-soft btn-small" onClick={()=>reviewOperator(o.id,"REJECTED")}>Reject</button></div></div>)}{!operatorApplicants.length&&<EmptyState text="No pending operator applications."/>}</div><div className="panel admin-users-panel" style={{marginTop:18}}><div className="eyebrow">CONTROLLED REQUEST ASSIGNMENT</div><h3>Unassigned ambulance requests · {dispatchQueue.requests?.length||0}</h3>{(dispatchQueue.requests||[]).map((r:any)=><div className="admin-user-row" key={r.id}><div><b>{r.patientName}</b><small>{r.pickupAddress} → {r.destinationHospital} · {r.phone}</small></div><div className="inline-actions"><select className="field" value={assignmentChoice[r.id]||""} onChange={e=>setAssignmentChoice(a=>({...a,[r.id]:e.target.value}))}><option value="">Select verified operator</option>{(dispatchQueue.operators||[]).map((o:any)=><option key={o.id} value={o.id}>{o.companyName} · {o.vehicleRegistration}</option>)}</select><button className="btn btn-primary btn-small" onClick={()=>assignOperator(r.id)} disabled={!dispatchQueue.operators?.length}>Assign</button></div></div>)}{!dispatchQueue.requests?.length&&<EmptyState text="No unassigned requests awaiting assignment."/>}<small className="form-note">Assignment is an internal platform record only. It does not contact the operator, guarantee availability, or dispatch a vehicle.</small></div><small className="form-note">Role and account changes are written to the server audit log. Do not grant elevated roles without verifying the account owner.</small></div></>}<div className="admin-grid">{[["Users","User management",Users],["Doctors","Doctor verification",Stethoscope],["Hospitals","Hospital verification",Hospital],["Ambulance","Operator management",Ambulance],["Blood Bank","Donor verification",Droplets],["Emergency","Request management",Siren],["Analytics","Platform reports",Activity],["Security","Audit logs & permissions",ShieldCheck]].map(([a,b,I]:any)=><div className="admin-tile" key={a}><I/><b>{a}</b><small>{b}</small><span>Foundation</span></div>)}</div></>;
}
function RegionSettings({t,country,countries,onCountry,lang,onLanguage}:{t:(a:string,b:string)=>string;country:CountryConfig;countries:CountryConfig[];onCountry:(v:string)=>void;lang:"bn"|"en";onLanguage:(v:"bn"|"en")=>void}) {
  const currency = new Intl.NumberFormat(country.locale,{style:"currency",currency:country.currency,maximumFractionDigits:2}).format(1234.56);
  const date = new Intl.DateTimeFormat(country.locale,{dateStyle:"full",timeZone:country.timeZone}).format(new Date("2026-12-13T12:00:00Z"));
  const time = new Intl.DateTimeFormat(country.locale,{timeStyle:"short",timeZone:country.timeZone}).format(new Date());
  return <><SectionTitle eyebrow="BUILD 09 · INTERNATIONALIZATION" title={t("দেশ ও ভাষা সেটিংস","Country & Language Settings")} subtitle={t("আপনার দেশ, ভাষা, মুদ্রা ও সময় অঞ্চল নির্বাচন করুন। পছন্দ এই ব্রাউজারে সংরক্ষিত থাকবে।","Choose your country, language, currency and time zone. Preferences are saved in this browser.")}/><div className="region-grid"><div className="panel region-panel"><div className="contact-icon"><Globe2/></div><h3>{t("দেশ নির্বাচন","Select country")}</h3><p className="muted">{t("দেশ অনুযায়ী আঞ্চলিক ফরম্যাট নির্ধারিত হবে।","Regional formats follow the selected country.")}</p><label className="field-label">{t("দেশ","Country")}</label><select className="field" value={country.code} onChange={e=>onCountry(e.target.value)}>{countries.map(c=><option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}</select><div className="region-detail"><span>{t("মুদ্রা","Currency")}</span><b>{country.currency}</b></div><div className="region-detail"><span>{t("টাইমজোন","Time zone")}</span><b>{country.timeZone}</b></div><div className="region-detail"><span>{t("জরুরি নম্বর","Emergency number")}</span><b>{country.emergency}</b></div></div><div className="panel region-panel"><div className="contact-icon"><Languages/></div><h3>{t("ভাষা নির্বাচন","Select language")}</h3><p className="muted">{t("বর্তমানে বাংলা ও ইংরেজি ইন্টারফেস উপলব্ধ।","Bengali and English interface options are currently available.")}</p><label className="field-label">{t("ইন্টারফেস ভাষা","Interface language")}</label><select className="field" value={lang} onChange={e=>onLanguage(e.target.value as "bn"|"en")}><option value="bn">বাংলা</option><option value="en">English</option></select><div className="region-detail"><span>{t("তারিখের নমুনা","Date format preview")}</span><b>{date}</b></div><div className="region-detail"><span>{t("সময়","Local time")}</span><b>{time}</b></div><div className="region-detail"><span>{t("মুদ্রার নমুনা","Currency preview")}</span><b>{currency}</b></div></div></div><div className="notice-box region-note"><ShieldCheck size={17}/>{t("আপনার নির্বাচন এই ডিভাইসের ব্রাউজারে সংরক্ষিত হয়। অ্যাকাউন্ট-ভিত্তিক sync এবং সম্পূর্ণ সব ভাষার অনুবাদ পরবর্তী ধাপে যুক্ত হবে।","Your selection is stored in this browser. Account-level sync and complete translations for every module are future work.")}</div></>;
}

function mapRole(role:string): Role {
  const map:Record<string,Role>={PATIENT:"Patient",DOCTOR:"Doctor",HOSPITAL:"Hospital",AMBULANCE_OPERATOR:"Ambulance Operator",ADMIN:"Admin"};
  return map[role] || "Public";
}
function authMessage(code:string) {
  const messages:Record<string,string>={INVALID_CREDENTIALS:"ইমেইল বা পাসওয়ার্ড সঠিক নয়।",EMAIL_OR_PHONE_ALREADY_REGISTERED:"এই ইমেইল বা ফোন নম্বর আগে নিবন্ধিত হয়েছে।",VALIDATION_ERROR:"তথ্যগুলো যাচাই করুন। পাসওয়ার্ডে কমপক্ষে ১০ অক্ষর, একটি অক্ষর ও একটি সংখ্যা দিন।",ACCOUNT_UNAVAILABLE:"অ্যাকাউন্টটি বর্তমানে সক্রিয় নয়।"};
  return messages[code] || `Authentication error: ${code}`;
}
function AuthModal({mode,setMode,busy,onClose,onSubmit,t}:{mode:"login"|"register";setMode:(v:"login"|"register")=>void;busy:boolean;onClose:()=>void;onSubmit:(f:FormData)=>void;t:(a:string,b:string)=>string}) {
  return <div className="auth-backdrop" role="presentation"><div className="auth-modal panel" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button className="icon-btn auth-close" onClick={onClose} aria-label="Close"><X/></button><div className="contact-icon"><HeartPulse/></div><h2 id="auth-title">{mode==="login"?t("MEDICARE-এ লগইন","Sign in to MEDICARE"):t("নতুন অ্যাকাউন্ট তৈরি করুন","Create your account")}</h2><p>{t("আপনার অ্যাকাউন্ট নিরাপদভাবে ব্যবহার করুন।","Access your account securely.")}</p><form onSubmit={e=>{e.preventDefault();onSubmit(new FormData(e.currentTarget));}}>
    {mode==="register"&&<><label className="field-label">{t("পূর্ণ নাম","Full name")}</label><input className="field" name="name" minLength={2} maxLength={80} required/><label className="field-label">{t("ফোন (ঐচ্ছিক)","Phone (optional)")}</label><input className="field" name="phone" type="tel"/></>}
    <label className="field-label">Email</label><input className="field" name="email" type="email" autoComplete="email" required/><label className="field-label">{t("পাসওয়ার্ড","Password")}</label><input className="field" name="password" type="password" minLength={mode==="register"?10:1} maxLength={72} autoComplete={mode==="login"?"current-password":"new-password"} required/>
    {mode==="register"&&<small className="auth-hint">{t("কমপক্ষে ১০ অক্ষর, অন্তত একটি ইংরেজি অক্ষর ও একটি সংখ্যা।","At least 10 characters, including a letter and a number.")}</small>}
    <button className="btn btn-primary full" disabled={busy}>{busy?t("অপেক্ষা করুন...","Please wait..."):mode==="login"?t("লগইন","Sign in"):t("অ্যাকাউন্ট তৈরি","Create account")}</button></form><div className="auth-switch">{mode==="login"?t("অ্যাকাউন্ট নেই?","No account?"):t("আগে থেকেই অ্যাকাউন্ট আছে?","Already registered?")} <button onClick={()=>setMode(mode==="login"?"register":"login")}>{mode==="login"?t("রেজিস্টার করুন","Register"):t("লগইন করুন","Sign in")}</button></div><small className="auth-hint">{t("নিবন্ধনের পর ডিফল্ট ভূমিকা Patient। Admin অনুমতি সার্ভার থেকে নিয়ন্ত্রিত।","New accounts are Patient by default. Admin privileges are server-controlled.")}</small></div></div>;
}

function EmptyState({text}:{text:string}) {return <div className="empty-state"><CircleHelp size={22}/><p>{text}</p></div>}
export default App;
