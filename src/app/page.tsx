"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { FormEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getRank } from "@/lib/ranks";
import { localDayKey } from "@/lib/dates";
import { hydrationForDay } from "@/lib/hydration";
import { progressPercent } from "@/lib/progress";
import { createClient } from "@/lib/supabase/client";
import { Activity, ArrowRight, Bell, CalendarDays, Check, ChevronDown, Clock3, Download, Dumbbell, Flame, Home, LogOut, Menu, Plus, Settings2, ShieldCheck, Sparkles, Target, TrendingUp, UserRound, Utensils, Wallet, X, Zap } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, BarChart, Bar } from "recharts";
type Tab = "Overview" | "Training" | "Nutrition" | "Budget" | "Progress" | "Settings";
type Log = { id: number; label: string; amount: number; unit: string; time: string };
type BodyMetric = { id: string; measured_at: string; weight_kg: number | null; waist_cm?: number | null; sleep_hours?: number | null; energy_level?: number | null };
type BudgetEntry = {id:string;entry_date:string;category:string;description:string;amount:number;entry_type:"expense"|"allowance"|"income"};
type FoodEntry = {id:string;food_name:string;serving_description:string;meal_type:string;calories:number;protein_g:number;carbs_g:number;fat_g:number;logged_at:string};
const nav: {name:Tab;icon:typeof Home}[] = [{name:"Overview",icon:Home},{name:"Training",icon:Dumbbell},{name:"Nutrition",icon:Utensils},{name:"Budget",icon:Wallet},{name:"Progress",icon:TrendingUp}];
const money=(n:number)=>"₱"+n.toLocaleString("en-PH",{maximumFractionDigits:0});
const todayLabel=()=>new Intl.DateTimeFormat("en-PH",{weekday:"short",month:"short",day:"2-digit"}).format(new Date()).toUpperCase();

export default function FitLedger(){
 const [tab,setTab]=useState<Tab>("Overview"),[mobileMenu,setMobileMenu]=useState(false),[water,setWater]=useState(0),[waterDate,setWaterDate]=useState(""),[protein,setProtein]=useState(0),[calories,setCalories]=useState(0),[carbs,setCarbs]=useState(0),[fat,setFat]=useState(0),[calorieGoal,setCalorieGoal]=useState(0),[proteinGoal,setProteinGoal]=useState(0),[carbGoal,setCarbGoal]=useState(0),[fatGoal,setFatGoal]=useState(0),[spent,setSpent]=useState(0),[weight,setWeight]=useState(""),[toast,setToast]=useState(""),[logs,setLogs]=useState<Log[]>([]),[xp,setXp]=useState(0),[metricHistory,setMetricHistory]=useState<BodyMetric[]>([]),[foodEntries,setFoodEntries]=useState<FoodEntry[]>([]),[budgetEntries,setBudgetEntries]=useState<BudgetEntry[]>([]),[hydrated,setHydrated]=useState(false),[storageOwner,setStorageOwner]=useState<string|null>(null),[stateOwnerReady,setStateOwnerReady]=useState(false);
 const [workoutStreak,setWorkoutStreak]=useState(0),[workoutsThisWeek,setWorkoutsThisWeek]=useState(0),[workoutDaysThisWeek,setWorkoutDaysThisWeek]=useState<string[]>([]),[consistencyLoading,setConsistencyLoading]=useState(true),[consistencyError,setConsistencyError]=useState("");
  const [displayName,setDisplayName]=useState("Your profile"),[accountEmail,setAccountEmail]=useState("");
 useEffect(()=>{
  if(!mobileMenu)return;
  const previousOverflow=document.body.style.overflow;
  document.body.style.overflow="hidden";
  const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==="Escape")setMobileMenu(false);};
  window.addEventListener("keydown",closeOnEscape);
  return()=>{
   document.body.style.overflow=previousOverflow;
   window.removeEventListener("keydown",closeOnEscape);
  };
 },[mobileMenu]);
 useEffect(()=>{
  let active=true;
  const applyAppState=(d:any)=>{
   const hydration=hydrationForDay(d.water,d.waterDate,localDayKey(new Date()));
   setWater(hydration.count);
   setWaterDate(hydration.day);
   setProtein(d.nutritionVersion===2?(d.protein??0):0);
   setCalories(d.nutritionVersion===2?(d.calories??0):0);
   setCarbs(d.nutritionVersion===2?(d.carbs??0):0);
   setFat(d.nutritionVersion===2?(d.fat??0):0);
   setCalorieGoal(d.calorieGoal??0);
   setProteinGoal(d.proteinGoal??0);
   setCarbGoal(d.carbGoal??0);
   setFatGoal(d.fatGoal??0);
   setSpent(d.spent??0);
   setWeight(d.weight??"");
   setLogs(Array.isArray(d.logs)?d.logs:[]);
   setXp(d.xp??0);
  };
  (async()=>{
   try{
    const supabase=createClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError)throw authError;
    if(!user)return;
    if(active)setStorageOwner(user.id);
    const localKey="fitledger-v1:"+user.id;
    try{
     const raw=localStorage.getItem(localKey);
     if(raw&&active)applyAppState(JSON.parse(raw));
    }catch(error){console.warn("Account-local state restore failed",error);}
    const {data:profile,error:profileError}=await supabase.from("profiles").select("app_state").eq("id",user.id).maybeSingle();
    if(profileError)throw profileError;
    const cloudState=profile?.app_state;
    if(cloudState&&Object.keys(cloudState).length&&active){
     applyAppState(cloudState);
     try{localStorage.setItem(localKey,JSON.stringify(cloudState));}catch(error){console.warn("Account-local backup could not be refreshed",error);}
    }
    if(active)setStateOwnerReady(true);
    const preferredName=typeof user.user_metadata?.display_name==="string"&&user.user_metadata.display_name.trim()?user.user_metadata.display_name.trim():"Your profile";
    if(active){setDisplayName(preferredName);setAccountEmail(user.email??"");}
    const dayStart=new Date();dayStart.setHours(0,0,0,0);
    const dayEnd=new Date(dayStart);dayEnd.setDate(dayEnd.getDate()+1);
    const localDate=localDayKey(new Date());
    const [budgetResult,foodResult,metricResult]=await Promise.all([
     supabase.from("budget_entries").select("id,entry_date,category,description,amount,entry_type").eq("user_id",user.id).eq("entry_date",localDate),
     supabase.from("food_entries").select("id,food_name,serving_description,meal_type,calories,protein_g,carbs_g,fat_g,logged_at").eq("user_id",user.id).gte("logged_at",dayStart.toISOString()).lt("logged_at",dayEnd.toISOString()).order("logged_at",{ascending:false}),
     supabase.from("body_metrics").select("id,measured_at,weight_kg,waist_cm,sleep_hours,energy_level").eq("user_id",user.id).order("measured_at",{ascending:false}).limit(30)
    ]);
    if(budgetResult.error)console.warn("Today's budget could not load",budgetResult.error);
    else if(active&&budgetResult.data){
     const rows=budgetResult.data as BudgetEntry[];
     setBudgetEntries(rows);
     setSpent(rows.filter(row=>row.entry_type==="expense").reduce((sum,row)=>sum+Number(row.amount||0),0));
    }
    if(foodResult.error)console.warn("Today's food diary could not load",foodResult.error);
    else if(active&&foodResult.data){
     const rows=foodResult.data as FoodEntry[];
     setFoodEntries(rows);
     setCalories(rows.reduce((sum,row)=>sum+Number(row.calories||0),0));
     setProtein(rows.reduce((sum,row)=>sum+Number(row.protein_g||0),0));
     setCarbs(rows.reduce((sum,row)=>sum+Number(row.carbs_g||0),0));
     setFat(rows.reduce((sum,row)=>sum+Number(row.fat_g||0),0));
    }
    if(metricResult.error)console.warn("Body measurements could not load",metricResult.error);
    else if(active&&metricResult.data){
     const rows=metricResult.data as BodyMetric[];
     setMetricHistory(rows);
     const latest=rows.find(row=>row.weight_kg!==null);
     if(latest)setWeight(String(latest.weight_kg));
    }
   }catch(error){console.error("FitLedger account data load failed",error);}
   finally{if(active)setHydrated(true);}
  })();
  return()=>{active=false;};
 },[]);
 useEffect(()=>{if(!hydrated)return;const rollover=()=>{const hydration=hydrationForDay(water,waterDate,localDayKey(new Date()));if(hydration.day!==waterDate){setWater(hydration.count);setWaterDate(hydration.day);}};window.addEventListener("focus",rollover);document.addEventListener("visibilitychange",rollover);const interval=window.setInterval(rollover,60000);return()=>{window.removeEventListener("focus",rollover);document.removeEventListener("visibilitychange",rollover);window.clearInterval(interval);};},[hydrated,water,waterDate]);
 useEffect(()=>{
  let active=true;
  (async()=>{
   try{
    const supabase=createClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError)throw authError;
    if(!user){if(active){setWorkoutStreak(0);setWorkoutsThisWeek(0);setWorkoutDaysThisWeek([]);}return;}
    const today=new Date();today.setHours(0,0,0,0);
    const from=new Date(today);from.setDate(from.getDate()-370);
    const {data,error}=await supabase.from("workout_sessions").select("started_at").eq("user_id",user.id).gte("started_at",from.toISOString()).order("started_at",{ascending:false}).limit(400);
    if(error)throw error;
    const days=new Set((data||[]).map(row=>localDayKey(new Date(row.started_at))));
    const todayKey=localDayKey(today);
    const yesterday=new Date(today);yesterday.setDate(yesterday.getDate()-1);
    const cursor=days.has(todayKey)?new Date(today):yesterday;
    let streak=0;
    while(days.has(localDayKey(cursor))&&streak<370){streak++;cursor.setDate(cursor.getDate()-1);}
    const weekKeys=Array.from({length:7},(_,index)=>{const day=new Date(today);day.setDate(day.getDate()-6+index);return localDayKey(day);});
    const activeDays=weekKeys.filter(day=>days.has(day));
    if(active){setWorkoutStreak(streak);setWorkoutsThisWeek(activeDays.length);setWorkoutDaysThisWeek(activeDays);}
   }catch(error){console.error("Workout consistency load failed",error);if(active)setConsistencyError("Workout history is temporarily unavailable.");}
   finally{if(active)setConsistencyLoading(false);}
  })();
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  if(!hydrated||!stateOwnerReady||!storageOwner)return;
  const state={water,waterDate,protein,calories,carbs,fat,calorieGoal,proteinGoal,carbGoal,fatGoal,nutritionVersion:2,spent,weight,logs,xp};
  try{localStorage.setItem("fitledger-v1:"+storageOwner,JSON.stringify(state));}
  catch(error){console.warn("Account-local backup could not be saved",error);}
  const timer=window.setTimeout(async()=>{
   try{
    const supabase=createClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError)throw authError;
    if(!user||user.id!==storageOwner)return;
    const {error}=await supabase.from("profiles").upsert({id:user.id,display_name:user.user_metadata?.display_name??null,app_state:state,updated_at:new Date().toISOString()},{onConflict:"id"});
    if(error)console.error("FitLedger cloud sync failed",error);
   }catch(error){console.error("FitLedger cloud sync failed",error);}
  },700);
  return()=>window.clearTimeout(timer);
 },[hydrated,stateOwnerReady,storageOwner,water,waterDate,protein,calories,carbs,fat,calorieGoal,proteinGoal,carbGoal,fatGoal,spent,weight,logs,xp]);
 const toastTimer=useRef<number|null>(null);
 useEffect(()=>()=>{if(toastTimer.current)window.clearTimeout(toastTimer.current);},[]);
 const notify=(s:string)=>{if(toastTimer.current)window.clearTimeout(toastTimer.current);setToast(s);toastTimer.current=window.setTimeout(()=>{setToast("");toastTimer.current=null;},2400);};
 const addLog=(label:string,amount:number,unit:string)=>{setLogs(p=>[{id:Date.now(),label,amount,unit,time:"Just now"},...p].slice(0,8));notify("Activity logged.");};
 const pct=progressPercent;
 const saveWeight=async(value:string,waist?:number):Promise<boolean>=>{try{const supabase=createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user){notify("Please sign in again.");return false;}const {data,error}=await supabase.from("body_metrics").insert({user_id:user.id,weight_kg:Number(value),...(waist===undefined?{}:{waist_cm:waist}),measured_at:new Date().toISOString()}).select("id,measured_at,weight_kg,waist_cm,sleep_hours,energy_level").single();if(error||!data)throw error||new Error("No measurement was returned");setWeight(value);setMetricHistory(v=>[data as BodyMetric,...v].slice(0,30));notify(waist===undefined?"Weight check-in saved.":"Weight and waist check-in saved.");return true;}catch(error){console.error("Body check-in save failed",error);notify("Could not save your check-in. Try again.");return false;}};
 return (
  <main className="app-shell">
   <a className="skip-link" href="#fitledger-content">Skip to main content</a>
   {mobileMenu&&<button type="button" className="sidebar-backdrop" aria-label="Close navigation menu" onClick={()=>setMobileMenu(false)}/>}
   <aside id="fitledger-sidebar" className={`sidebar ${mobileMenu?"sidebar-open":""}`}>
    <div className="brand">
     <div className="brand-mark"><Activity size={19}/></div>
     <span>fit<span className="brand-light">ledger</span></span>
     <button className="mobile-close icon-btn" onClick={()=>setMobileMenu(false)} aria-label="Close menu"><X size={18}/></button>
    </div>
    <div className="workspace-label">YOUR SPACE</div>
    <nav className="side-nav" aria-label="Primary navigation">
     {nav.map(({name,icon:Icon})=>(
      <button key={name} onClick={()=>{setTab(name);setMobileMenu(false);}} aria-current={tab===name?"page":undefined} className={`nav-item ${tab===name?"active":""}`}>
       <Icon size={18}/><span>{name}</span>{name==="Training"&&<span className="nav-dot"/>}
      </button>
     ))}
    </nav>
    <div className="sidebar-bottom">
     <div className="coach-card"><div className="coach-icon"><Sparkles size={16}/></div><div><strong>Small steps count.</strong><p>Consistency beats perfection.</p></div></div>
     <button className={`nav-item settings ${tab==="Settings"?"active":""}`} aria-current={tab==="Settings"?"page":undefined} onClick={()=>{setTab("Settings");setMobileMenu(false);}}><Settings2 size={18}/><span>Settings</span></button>
     <button type="button" className="profile-row" onClick={()=>{setTab("Settings");setMobileMenu(false);}} aria-label="Open account settings"><div className="avatar">{displayName==="Your profile"?"K":displayName.trim().charAt(0).toUpperCase()}</div><div className="profile-copy"><strong>{displayName}</strong><span>{accountEmail||"Account & privacy"}</span></div><ChevronDown size={15} className="muted"/></button>
    </div>
   </aside>
   <section id="fitledger-content" className="main-panel">
    <header className="topbar">
     <button className="icon-btn mobile-menu-btn" onClick={()=>setMobileMenu(true)} aria-label="Open menu" aria-controls="fitledger-sidebar" aria-expanded={mobileMenu}><Menu size={20}/></button>
     <div className="breadcrumb">FITLEDGER <span>/</span> <b>{tab.toUpperCase()}</b></div>
     <div className="top-actions"><span className="date-chip"><CalendarDays size={14}/> {todayLabel()}</span><button className="icon-btn notification" onClick={()=>notify("You're all caught up")} aria-label="Notifications"><Bell size={18}/><i/></button></div>
    </header>
    <div className="content-wrap">
     <AnimatePresence mode="wait">
      <motion.div key={tab} initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-6}} transition={{duration:.22,ease:"easeOut"}}>
       {tab==="Overview"&&<Overview protein={protein} calories={calories} calorieGoal={calorieGoal} proteinGoal={proteinGoal} water={water} spent={spent} logs={logs} setTab={setTab} pct={pct} xp={xp} workoutStreak={workoutStreak} workoutsThisWeek={workoutsThisWeek} workoutDaysThisWeek={workoutDaysThisWeek} consistencyLoading={consistencyLoading} consistencyError={consistencyError}/>}
       {tab==="Training"&&<Training addLog={addLog}/>}
       {tab==="Nutrition"&&<Nutrition protein={protein} calories={calories} carbs={carbs} fat={fat} calorieGoal={calorieGoal} proteinGoal={proteinGoal} carbGoal={carbGoal} fatGoal={fatGoal} setCalorieGoal={setCalorieGoal} setProteinGoal={setProteinGoal} setCarbGoal={setCarbGoal} setFatGoal={setFatGoal} water={water} setWater={(value)=>{setWater(value);setWaterDate(localDayKey(new Date()));}} setProtein={setProtein} setCalories={setCalories} setCarbs={setCarbs} setFat={setFat} entries={foodEntries} setEntries={setFoodEntries} addLog={addLog}/>}
       {tab==="Budget"&&<Budget spent={spent} entries={budgetEntries} setEntries={setBudgetEntries} setSpent={setSpent}/>}
       {tab==="Progress"&&<Progress weight={weight} onSave={saveWeight} history={metricHistory} xp={xp}/>}
        {tab==="Settings"&&<Settings displayName={displayName} email={accountEmail} onProfileUpdate={setDisplayName}/>}
      </motion.div>
     </AnimatePresence>
     <footer className="footer-note"><ShieldCheck size={13}/> Your account syncs securely · local backup enabled <span>•</span> FitLedger preview 0.1</footer>
    </div>
   </section>
   <nav className="mobile-nav" aria-label="Mobile navigation">
    {nav.map(({name,icon:Icon})=>(
     <button type="button" key={name} onClick={()=>setTab(name)} aria-current={tab===name?"page":undefined} className={tab===name?"selected":""}><Icon size={19}/><span>{name==="Overview"?"Home":name}</span></button>
    ))}
   </nav>
   <AnimatePresence>
    {toast&&<motion.div className="toast" role="status" aria-live="polite" aria-atomic="true" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} exit={{opacity:0,y:10}}><Check size={16}/>{toast}</motion.div>}
   </AnimatePresence>
  </main>
 );
}
function RankCard({xp}:{xp:number}) {
 const rank=getRank(xp);
 return <section className="rank-card" aria-label="Fitness rank progression">
  <div className="rank-emblem" style={{"--rank-color":rank.color} as React.CSSProperties}><ShieldCheck size={28}/></div>
  <div className="rank-copy"><div className="eyebrow">YOUR FITNESS RANK</div><h2 style={{color:rank.color}}>{rank.rank}</h2><p>{rank.label} · {xp.toLocaleString()} XP earned</p>
   <div className="rank-progress"><span style={{width:rank.progress+"%",background:rank.color}}/></div>
   <small>{rank.nextRank ? rank.xpToNext.toLocaleString()+" XP to "+rank.nextRank : "Highest rank reached — keep setting your own records"}</small>
  </div><div className="rank-level"><strong>{rank.progress}%</strong><span>TO NEXT</span></div>
 </section>;
}
function Heading({eyebrow,title,description,action}:{eyebrow:string;title:React.ReactNode;description:string;action?:React.ReactNode}){return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;}
function Settings(p:{displayName:string;email:string;onProfileUpdate:(name:string)=>void}){
 const [draft,setDraft]=useState(p.displayName==="Your profile"?"":p.displayName);
 const [savingName,setSavingName]=useState(false),[exporting,setExporting]=useState(false),[signingOut,setSigningOut]=useState(false);
 const [message,setMessage]=useState(""),[error,setError]=useState("");
 const [legacyAvailable,setLegacyAvailable]=useState(false);
 useEffect(()=>{try{setLegacyAvailable(["fitledger-v1","fitledger-workout-builder","fitledger-favorite-meals","fitledger-progress-photos"].some(key=>window.localStorage.getItem(key)!==null));}catch{setLegacyAvailable(false);}},[]);
 useEffect(()=>setDraft(p.displayName==="Your profile"?"":p.displayName),[p.displayName]);
 const saveProfile=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();const name=draft.trim();setMessage("");setError("");
  if(!name||name.length>60){setError("Enter a display name between 1 and 60 characters.");return;}
  setSavingName(true);
  try{const supabase=createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)throw authError||new Error("Not signed in");const {error:updateError}=await supabase.auth.updateUser({data:{...(user.user_metadata??{}),display_name:name}});if(updateError)throw updateError;p.onProfileUpdate(name);setMessage("Display name updated.");}
  catch(saveError){console.error("Profile update failed",saveError);setError("Could not update your profile. Please try again.");}
  finally{setSavingName(false);}
 };
 const exportData=async()=>{
  setExporting(true);setMessage("");setError("");
  try{
   const supabase=createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)throw authError||new Error("Not signed in");
   const tableNames=["food_entries","budget_entries","body_metrics","workout_sessions","workout_sets"] as const;
   const records:Record<string,unknown[]>={};
   for(const table of tableNames){
    const rows:unknown[]=[];let offset=0;
    while(true){const {data,error:queryError}=await supabase.from(table).select("*").eq("user_id",user.id).order("id",{ascending:true}).range(offset,offset+499);if(queryError)throw queryError;const batch=(data??[]) as unknown[];rows.push(...batch);if(batch.length<500)break;offset+=500;}
    records[table]=rows;
   }
   const {data:profile,error:profileError}=await supabase.from("profiles").select("*").eq("id",user.id).maybeSingle();if(profileError)throw profileError;
   const deviceLocal:Record<string,unknown>={};
   for(const key of ["fitledger-v1:"+user.id,"fitledger-workout-builder:"+user.id,"fitledger-favorite-meals:"+user.id,"fitledger-progress-photos:"+user.id]){
    try{const raw=window.localStorage.getItem(key);if(raw!==null)deviceLocal[key]=JSON.parse(raw);}
    catch{const raw=window.localStorage.getItem(key);if(raw!==null)deviceLocal[key]=raw;}
   }
   const payload={format:"FitLedger personal data export",version:1,exported_at:new Date().toISOString(),account:{email:user.email??null,display_name:user.user_metadata?.display_name??null},profile,records,device_local:deviceLocal};
   const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});const objectUrl=window.URL.createObjectURL(blob);const link=document.createElement("a");link.href=objectUrl;link.download=`fitledger-export-${localDayKey(new Date())}.json`;document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>window.URL.revokeObjectURL(objectUrl),1000);
   setMessage("Your export is ready. It includes account records and supported local device data.");
  }catch(exportError){console.error("Data export failed",exportError);setError("Could not export all records. Check your connection and try again; no partial file was created.");}
  finally{setExporting(false);}
 };
 const downloadLegacyBackup=()=>{
  if(!legacyAvailable)return;
  if(!window.confirm("This older backup is not linked to a signed-in account. Only download it if you recognize it as your own data. It may contain information from another person who used this device. The backup will not be imported or deleted."))return;
  setExporting(true);setMessage("");setError("");
  try{
   const deviceLocal:Record<string,unknown>={};
   for(const key of ["fitledger-v1","fitledger-workout-builder","fitledger-favorite-meals","fitledger-progress-photos"]){
    const raw=window.localStorage.getItem(key);
    if(raw!==null){try{deviceLocal[key]=JSON.parse(raw);}catch{deviceLocal[key]=raw;}}
   }
   const blob=new Blob([JSON.stringify({format:"FitLedger unassigned legacy device backup",version:1,warning:"This data was not associated with a verified account. Review ownership before importing it anywhere.",exported_at:new Date().toISOString(),device_local:deviceLocal},null,2)],{type:"application/json"});
   const objectUrl=window.URL.createObjectURL(blob);const link=document.createElement("a");link.href=objectUrl;link.download="fitledger-legacy-device-backup-"+localDayKey(new Date())+".json";document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>window.URL.revokeObjectURL(objectUrl),1000);
   setMessage("Legacy device backup downloaded separately. It was not changed or imported.");
  }catch(exportError){console.error("Legacy backup export failed",exportError);setError("Could not download the older device backup.");}
  finally{setExporting(false);}
 };
 const signOut=async()=>{
  if(!window.confirm("Sign out of FitLedger on this device?"))return;setSigningOut(true);setError("");
  try{const {error:signOutError}=await createClient().auth.signOut();if(signOutError)throw signOutError;window.location.assign("/login");}
  catch(signOutError){console.error("Sign out failed",signOutError);setError("Could not sign out. Please try again.");setSigningOut(false);}
 };
 const avatar=p.displayName==="Your profile"?"K":p.displayName.trim().charAt(0).toUpperCase();
 return <><Heading eyebrow="ACCOUNT / PREFERENCES" title={<>Your data, <em>your control.</em></>} description="Manage your profile and keep a portable copy of your FitLedger records."/>
  <div className="settings-grid">
   <section className="panel-card settings-card">
    <div className="panel-head"><div><div className="eyebrow">ACCOUNT PROFILE</div><h3>Your account</h3></div><UserRound size={18} className="muted"/></div>
    <div className="settings-account"><div className="avatar settings-avatar">{avatar}</div><div className="settings-account-copy"><strong>{p.displayName}</strong><span>{p.email||"Signed-in account"}</span></div></div>
    <form className="settings-form" onSubmit={saveProfile}>
     <label className="settings-field">Display name<input value={draft} onChange={event=>setDraft(event.target.value)} maxLength={60} autoComplete="nickname" placeholder="How should FitLedger address you?" required/></label>
     <button className="food-save-btn" type="submit" disabled={savingName}>{savingName?"Saving…":"Save display name"} <Check size={15}/></button>
    </form>
    <p className="settings-note">Your email address is used for sign-in and cannot be changed here. Your display name is stored in your account profile.</p>
   </section>
   <section className="panel-card settings-card">
    <div className="panel-head"><div><div className="eyebrow">PORTABILITY</div><h3>Export your data</h3></div><Download size={18} className="muted"/></div>
    <p className="settings-description">Create one JSON file containing your saved food diary, budget entries, body measurements, workout sessions and sets, profile data, and supported local device records.</p>
    <div className="settings-data-list"><div className="settings-data-item"><Utensils size={15}/> Food diary and nutrition history</div><div className="settings-data-item"><Wallet size={15}/> Spending and budget records</div><div className="settings-data-item"><Dumbbell size={15}/> Workout sessions, sets and templates</div><div className="settings-data-item"><Activity size={15}/> Body measurements and local progress photos</div></div>
    <button className="food-save-btn settings-export-btn" type="button" onClick={()=>void exportData()} disabled={exporting}>{exporting?"Preparing your export…":"Download personal data"} <Download size={15}/></button>
    <p className="settings-note">The export can contain private health, food, spending and photo information. Keep the downloaded file somewhere secure. Large histories may take a little longer to prepare.</p>
    {legacyAvailable&&<div className="legacy-backup-card"><div><b>Older device backup found</b><p>This backup is not tied to an account, so FitLedger keeps it separate to avoid mixing data between people who share a device.</p></div><button type="button" className="settings-secondary-btn" onClick={downloadLegacyBackup} disabled={exporting}>Download older backup</button></div>}
   </section>
  </div>
  {(message||error)&&<p className={`settings-status ${error?"error":""}`} role={error?"alert":"status"} aria-live="polite">{error||message}</p>}
  <section className="panel-card settings-privacy"><ShieldCheck size={19}/><div><h3>Where your information lives</h3><p>Food, budget, body and workout records are associated with your signed-in account. Daily app preferences, workout drafts, quick meals and progress photos are stored in this browser under your signed-in account. Older unscoped backups are kept separately and can be downloaded only after an ownership warning; they are never automatically imported. FitLedger does not enable offline caching of authenticated records.</p></div></section>
  <section className="panel-card settings-signout"><div><h3>Sign out</h3><p>End your FitLedger session on this device. Your saved records are not deleted.</p></div><button type="button" className="settings-danger-btn" onClick={()=>void signOut()} disabled={signingOut}>{signingOut?"Signing out…":"Sign out"} <LogOut size={15}/></button></section>
 </>;
}
function Overview(p:{protein:number;calories:number;calorieGoal:number;proteinGoal:number;water:number;spent:number;logs:Log[];setTab:(t:Tab)=>void;pct:(v:number,t:number)=>number;xp:number;workoutStreak:number;workoutsThisWeek:number;workoutDaysThisWeek:string[];consistencyLoading:boolean;consistencyError:string}){
 const weekDayKeys=Array.from({length:7},(_,index)=>{const day=new Date();day.setHours(0,0,0,0);day.setDate(day.getDate()-6+index);return localDayKey(day);});
 return <><Heading eyebrow={todayLabel()} title={<>Build your <em>momentum.</em></>} description="A little progress, repeated often, adds up." action={<button className="primary-btn" onClick={()=>p.setTab("Training")}><Plus size={16}/> Log activity</button>}/><RankCard xp={p.xp}/><div className="hero-grid"><div className="hero-card"><div className="hero-top"><span className="pill"><span className="live-dot"/> TODAY&apos;S FOCUS</span><span className="hero-date">PERSONAL PLAN</span></div><div className="hero-main"><div><div className="hero-kicker">YOUR TRAINING WORKSPACE</div><h2>Build a session</h2><p>Choose exercises, sets, reps and load</p></div><div className="hero-graphic"><div className="orb orb-one"/><div className="orb orb-two"/><Dumbbell size={58}/></div></div><div className="hero-bottom"><div><Clock3 size={15}/> Custom exercises <span>·</span> saved history</div><button className="hero-link" onClick={()=>p.setTab("Training")}>View session <ArrowRight size={15}/></button></div></div><div className="streak-card"><div className="streak-icon"><Flame size={19}/></div><div className="eyebrow">YOUR CONSISTENCY</div><div className="streak-number">{p.consistencyLoading||p.consistencyError?"—":p.workoutsThisWeek}<small> / 7 days</small></div><p>{p.consistencyLoading?"Checking your saved workout history…":p.consistencyError|| (p.workoutsThisWeek===0?"Save a workout to start your weekly record.":"Days with at least one saved workout this week.")}</p><div className="streak-bars" aria-label={p.consistencyLoading?"Loading workout days":p.consistencyError?"Workout history unavailable":`${p.workoutsThisWeek} of 7 days with a workout`}>{weekDayKeys.map(day=><span key={day} className={!p.consistencyLoading&&!p.consistencyError&&p.workoutDaysThisWeek.includes(day)?"filled":""} title={new Date(day+"T00:00:00").toLocaleDateString("en-PH",{weekday:"long"})}/>)}</div><div className="streak-foot"><span>ACTIVE STREAK</span><b>{p.consistencyLoading||p.consistencyError?"—":`${p.workoutStreak} ${p.workoutStreak===1?"day":"days"}`}</b></div></div></div>
 <div className="section-heading"><div><div className="eyebrow">DAILY SNAPSHOT</div><h3>How you&apos;re tracking</h3></div><span className="subtle-label">TODAY SO FAR</span></div><div className="stats-grid"><Stat label="Energy intake" value={p.calories.toLocaleString()} unit="kcal" pct={p.calorieGoal>0?p.pct(p.calories,p.calorieGoal):0} foot={p.calorieGoal>0?`of ${p.calorieGoal.toLocaleString()} kcal goal`:"set a daily target to track intake"} icon={<Flame size={16}/>} tone="orange"/><Stat label="Protein" value={String(Math.round(p.protein))} unit="g" pct={p.proteinGoal>0?p.pct(p.protein,p.proteinGoal):0} foot={p.proteinGoal>0?`of ${p.proteinGoal} g goal`:"set a daily target to track protein"} icon={<Zap size={16}/>} tone="green"/><Stat label="Water" value={String(p.water)} unit="glasses" pct={0} foot="glasses logged today · target optional" icon={<Activity size={16}/>} tone="blue"/><Stat label="Food spending" value={money(p.spent)} unit="spent today" pct={0} foot="from your saved budget entries" icon={<Wallet size={16}/>} tone="violet"/></div>
 <div className="lower-grid"><div className="panel-card"><div className="panel-head"><div><div className="eyebrow">QUICK ACTIONS</div><h3>Keep it moving</h3></div><Sparkles size={17} className="muted"/></div><div className="quick-actions"><Quick icon={<Dumbbell size={18}/>} title="Log a workout" sub="Record sets & reps" onClick={()=>p.setTab("Training")}/><Quick icon={<Utensils size={18}/>} title="Add a meal" sub="Track food & macros" onClick={()=>p.setTab("Nutrition")}/><Quick icon={<Wallet size={18}/>} title="Check allowance" sub="See your food budget" onClick={()=>p.setTab("Budget")}/></div></div><div className="panel-card"><div className="panel-head"><div><div className="eyebrow">RECENT ACTIVITY</div><h3>Your daily log</h3></div><span className="subtle-label">{p.logs.length} ENTRIES</span></div>{p.logs.length===0?<div className="empty-state"><div className="empty-icon"><Activity size={20}/></div><b>Your story starts here</b><span>Log a meal, workout or water to see it here.</span></div>:<div className="activity-list">{p.logs.slice(0,4).map(l=><div className="activity-row" key={l.id}><span className="activity-mark"><Check size={14}/></span><span><b>{l.label}</b><small>{l.time}</small></span><strong>{l.amount} {l.unit}</strong></div>)}</div>}</div></div></>;
}
function Stat(p:{label:string;value:string;unit:string;pct:number;foot:string;icon:React.ReactNode;tone:string}){return <div className="stat-card"><div className="stat-top"><span>{p.label}</span><span className={`stat-icon ${p.tone}`}>{p.icon}</span></div><div className="stat-value">{p.value} <small>{p.unit}</small></div><div className="progress-track"><span style={{width:p.pct+"%"}}/></div><div className="stat-foot"><b>{p.pct}%</b> {p.foot}</div></div>;}
function Quick(p:{icon:React.ReactNode;title:string;sub:string;onClick:()=>void}){return <button onClick={p.onClick}><span className="quick-icon lime-bg">{p.icon}</span><span><b>{p.title}</b><small>{p.sub}</small></span><ArrowRight size={16}/></button>;}
type TrainingExercise={name:string;muscle:string;equipment:string;kind:"weighted"|"bodyweight"|"timed";sets:string;reps:string;weight:string};
const exerciseLibrary:TrainingExercise[]=[
 {name:"Barbell bench press",muscle:"Chest",equipment:"Barbell",kind:"weighted",sets:"3",reps:"8",weight:""},
 {name:"Dumbbell bench press",muscle:"Chest",equipment:"Dumbbells",kind:"weighted",sets:"3",reps:"10",weight:""},
 {name:"Incline dumbbell press",muscle:"Chest",equipment:"Dumbbells",kind:"weighted",sets:"3",reps:"10",weight:""},
 {name:"Push-up",muscle:"Chest",equipment:"Bodyweight",kind:"bodyweight",sets:"3",reps:"12",weight:""},
 {name:"Chest-supported row",muscle:"Back",equipment:"Dumbbells",kind:"weighted",sets:"3",reps:"10",weight:""},
 {name:"Lat pulldown",muscle:"Back",equipment:"Machine",kind:"weighted",sets:"3",reps:"10",weight:""},
 {name:"Pull-up",muscle:"Back",equipment:"Bodyweight",kind:"bodyweight",sets:"3",reps:"6",weight:""},
 {name:"One-arm dumbbell row",muscle:"Back",equipment:"Dumbbells",kind:"weighted",sets:"3",reps:"10",weight:""},
 {name:"Overhead press",muscle:"Shoulders",equipment:"Barbell",kind:"weighted",sets:"3",reps:"8",weight:""},
 {name:"Lateral raise",muscle:"Shoulders",equipment:"Dumbbells",kind:"weighted",sets:"3",reps:"12",weight:""},
 {name:"Face pull",muscle:"Shoulders",equipment:"Cable",kind:"weighted",sets:"2",reps:"15",weight:""},
 {name:"Barbell squat",muscle:"Legs",equipment:"Barbell",kind:"weighted",sets:"3",reps:"8",weight:""},
 {name:"Goblet squat",muscle:"Legs",equipment:"Dumbbells",kind:"weighted",sets:"3",reps:"10",weight:""},
 {name:"Leg press",muscle:"Legs",equipment:"Machine",kind:"weighted",sets:"3",reps:"10",weight:""},
 {name:"Romanian deadlift",muscle:"Legs",equipment:"Barbell",kind:"weighted",sets:"3",reps:"10",weight:""},
 {name:"Walking lunge",muscle:"Legs",equipment:"Dumbbells",kind:"weighted",sets:"2",reps:"12",weight:""},
 {name:"Plank",muscle:"Core",equipment:"Bodyweight",kind:"timed",sets:"3",reps:"30",weight:""},
 {name:"Dead bug",muscle:"Core",equipment:"Bodyweight",kind:"bodyweight",sets:"3",reps:"10",weight:""},
 {name:"Biceps curl",muscle:"Arms",equipment:"Dumbbells",kind:"weighted",sets:"3",reps:"12",weight:""},
 {name:"Hammer curl",muscle:"Arms",equipment:"Dumbbells",kind:"weighted",sets:"2",reps:"12",weight:""},
 {name:"Cable triceps pushdown",muscle:"Arms",equipment:"Cable",kind:"weighted",sets:"3",reps:"12",weight:""},
 {name:"Bench dip",muscle:"Arms",equipment:"Bodyweight",kind:"bodyweight",sets:"2",reps:"10",weight:""},
 {name:"Glute bridge",muscle:"Glutes",equipment:"Bodyweight",kind:"bodyweight",sets:"3",reps:"12",weight:""},
 {name:"Hip thrust",muscle:"Glutes",equipment:"Barbell",kind:"weighted",sets:"3",reps:"10",weight:""},
 {name:"Calf raise",muscle:"Legs",equipment:"Bodyweight",kind:"bodyweight",sets:"3",reps:"15",weight:""}
];
function Training({addLog}:{addLog:(l:string,a:number,u:string)=>void}){
 const [exercises,setExercises]=useState<TrainingExercise[]>([]);
 const [sessionTitle,setSessionTitle]=useState("My workout");
 const [sessionId,setSessionId]=useState<string|null>(null);
 const [done,setDone]=useState<string[]>([]);
 const [saving,setSaving]=useState<string|null>(null);
 const [message,setMessage]=useState("");
 const [history,setHistory]=useState<{id:string;title:string|null;started_at:string;sets:{id:string;exercise_name:string;set_number:number;reps:number;weight_kg:number|null}[]}[]>([]);
 const [historyLoading,setHistoryLoading]=useState(true);
 const [search,setSearch]=useState("");
 const [muscleFilter,setMuscleFilter]=useState("All");
 const [showLibrary,setShowLibrary]=useState(false);
 const [customName,setCustomName]=useState("");
 const [customMuscle,setCustomMuscle]=useState("Chest");
 const [goal,setGoal]=useState("Build muscle");
 const [level,setLevel]=useState("Beginner");
 const [equipment,setEquipment]=useState<string[]>(["Dumbbells","Barbell","Machine","Cable","Bodyweight"]);
 const [duration,setDuration]=useState("45");
 const [showPersonalize,setShowPersonalize]=useState(false);
 const [suggesting,setSuggesting]=useState(false);
 const [suggestionSource,setSuggestionSource]=useState("");
 const [templates,setTemplates]=useState<{name:string;exercises:TrainingExercise[]}[]>([]);const [customLibrary,setCustomLibrary]=useState<TrainingExercise[]>([]);
 const [templateName,setTemplateName]=useState("");const [split,setSplit]=useState("Push / Pull / Legs");const [weeklyPlan,setWeeklyPlan]=useState<Record<string,string>>({});const [showPlanner,setShowPlanner]=useState(false);
 const [showTemplates,setShowTemplates]=useState(false);
 const [expanded,setExpanded]=useState<number|null>(0);
 const [historyBusy,setHistoryBusy]=useState<string|null>(null);
 const [editingSet,setEditingSet]=useState<string|null>(null);
 const [editReps,setEditReps]=useState("");
 const [editLoad,setEditLoad]=useState("");
 const [builderOwner,setBuilderOwner]=useState<string|null>(null);
 useEffect(()=>{
  let active=true;
  (async()=>{
   try{
    const {data:{user},error}=await createClient().auth.getUser();
    if(error)throw error;
    if(!active||!user)return;
    const owner=user.id;
    const raw=localStorage.getItem("fitledger-workout-builder:"+owner);
    if(raw){
     const d=JSON.parse(raw);
     if(Array.isArray(d.exercises))setExercises(d.exercises);
     if(d.title)setSessionTitle(d.title);
     if(typeof d.sessionId==="string")setSessionId(d.sessionId);
     if(Array.isArray(d.done))setDone(d.done);
     if(d.goal)setGoal(d.goal);
     if(d.level)setLevel(d.level);
     if(Array.isArray(d.equipment))setEquipment(d.equipment);
     if(d.duration)setDuration(d.duration);
     if(Array.isArray(d.templates))setTemplates(d.templates);
     if(Array.isArray(d.customLibrary))setCustomLibrary(d.customLibrary);
     if(d.split)setSplit(d.split);
     if(d.weeklyPlan&&typeof d.weeklyPlan==="object")setWeeklyPlan(d.weeklyPlan);
    }
    if(active)setBuilderOwner(owner);
   }catch(error){console.warn("Workout builder restore failed",error);}
  })();
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  if(!builderOwner)return;
  try{localStorage.setItem("fitledger-workout-builder:"+builderOwner,JSON.stringify({exercises,title:sessionTitle,sessionId,done,goal,level,equipment,duration,templates,customLibrary,split,weeklyPlan}));}
  catch(error){console.warn("Workout builder backup could not be saved",error);}
 },[builderOwner,exercises,sessionTitle,sessionId,done,goal,level,equipment,duration,templates,customLibrary,split,weeklyPlan]);
 const [historyHasMore,setHistoryHasMore]=useState(false);
 const loadHistory=async(reset=true)=>{
  setHistoryLoading(true);
  try{
   const supabase=createClient();
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError)throw authError;
   if(!user){setHistory([]);setHistoryHasMore(false);return;}
   const offset=reset?0:history.length;
   const {data:sessions,error}=await supabase.from("workout_sessions").select("id,title,started_at").eq("user_id",user.id).order("started_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+9);
   if(error)throw error;
   const ids=(sessions||[]).map(x=>x.id);
   const sets:{id:string;session_id:string;exercise_name:string;set_number:number;reps:number;weight_kg:number|null}[]=[];
   if(ids.length){
    let setOffset=0;
    while(true){
     const result=await supabase.from("workout_sets").select("id,session_id,exercise_name,set_number,reps,weight_kg").eq("user_id",user.id).in("session_id",ids).order("session_id",{ascending:true}).order("exercise_name",{ascending:true}).order("set_number",{ascending:true}).range(setOffset,setOffset+499);
     if(result.error)throw result.error;
     const batch=result.data||[];
     sets.push(...batch);
     setOffset+=batch.length;
     if(batch.length<500)break;
    }
   }
   const mapped=(sessions||[]).map(x=>({...x,sets:sets.filter(y=>y.session_id===x.id)}));
   setHistory(current=>reset?mapped:[...current,...mapped]);
   setHistoryHasMore((sessions||[]).length===10);
   setMessage("");
  }catch(e){console.error("Workout history load failed",e);setMessage("Workout history could not load. Please refresh.");}
  finally{setHistoryLoading(false);}
 };
 // Intentionally load the first page once on mount; subsequent pages are user-triggered.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 useEffect(()=>{void loadHistory(true);},[]);
 const updateExercise=(index:number,key:keyof TrainingExercise,value:string)=>setExercises(old=>old.map((x,i)=>i===index?{...x,[key]:value}:x));
 const addExercise=(exercise:TrainingExercise)=>{if(exercises.some(x=>x.name.toLowerCase()===exercise.name.toLowerCase())){setMessage("That exercise is already in this workout.");return;}setExercises(old=>[...old, {...exercise}]);setExpanded(exercises.length);setShowLibrary(false);setSearch("");setMessage(exercise.name+" added to your workout.");};
 const removeExercise=(index:number)=>{setExercises(old=>old.filter((_,i)=>i!==index));setExpanded(null);};
 const saveExercise=async(exercise:TrainingExercise)=>{setMessage("");const count=Number(exercise.sets),reps=Number(exercise.reps),weight=exercise.weight.trim()===""?null:Number(exercise.weight);if(!Number.isInteger(count)||count<1||count>10||!Number.isInteger(reps)||reps<1||reps>1000||(weight!==null&&(!Number.isFinite(weight)||weight<0||weight>1000))){setMessage("Check sets, reps or duration, and load before saving.");return;}setSaving(exercise.name);try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user){setMessage("Please sign in to save a workout.");return;}let activeSession=sessionId;if(!activeSession){const {data,error}=await supabase.from("workout_sessions").insert({user_id:user.id,title:sessionTitle.trim()||"Workout"}).select("id").single();if(error||!data)throw error||new Error("Could not start workout");activeSession=data.id;setSessionId(activeSession);}if(activeSession){const {error:titleError}=await supabase.from("workout_sessions").update({title:sessionTitle.trim()||"Workout"}).eq("id",activeSession).eq("user_id",user.id);if(titleError)throw titleError;}const {data:existing,error:existingError}=await supabase.from("workout_sets").select("set_number").eq("user_id",user.id).eq("session_id",activeSession).eq("exercise_name",exercise.name).order("set_number",{ascending:false}).limit(1);if(existingError)throw existingError;const next=(existing?.[0]?.set_number||0)+1;const now=new Date().toISOString();const rows=Array.from({length:count},(_,i)=>({user_id:user.id,session_id:activeSession,exercise_name:exercise.name,set_number:next+i,reps,weight_kg:exercise.kind==="weighted"?weight:null,completed_at:now}));const {error}=await supabase.from("workout_sets").insert(rows);if(error)throw error;setDone(old=>old.includes(exercise.name)?old:[...old,exercise.name]);addLog(exercise.name,count,"sets");setMessage(exercise.name+" saved to this session.");await loadHistory();}catch(e){console.error("Workout save failed",e);setMessage("Could not save this exercise. Check your connection and try again.");}finally{setSaving(null);}};
 const filtered=[...exerciseLibrary,...customLibrary].filter(x=>(muscleFilter==="All"||x.muscle===muscleFilter)&&x.name.toLowerCase().includes(search.toLowerCase())&&(equipment.includes(x.equipment)||x.equipment==="Bodyweight"||x.equipment==="Custom"));
 const recommend=async()=>{setSuggesting(true);setMessage("");setSuggestionSource("");const profile={goal,level,equipment,duration,availableExercises:exerciseLibrary};try{const response=await fetch("/api/workout-suggestions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(profile)});if(!response.ok)throw new Error("AI service unavailable");const data=await response.json();if(Array.isArray(data.exercises)&&data.exercises.length){setExercises(data.exercises.map((x:TrainingExercise)=>({...x})));setSessionTitle(data.title||"Personalized workout");setSuggestionSource("AI personalized");setMessage("Your suggested workout is ready. Review it and adjust anything before training.");}}catch{const filteredLibrary=exerciseLibrary.filter(x=>equipment.includes(x.equipment));const byGoal=goal==="Build muscle"?["Chest","Back","Legs","Shoulders","Arms"]:goal==="Get stronger"?["Legs","Chest","Back","Shoulders"]:["Legs","Core","Back","Chest"];const count=Math.max(3,Math.min(7,Math.floor(Number(duration)/8)));const picked=byGoal.flatMap(m=>filteredLibrary.filter(x=>x.muscle===m)).slice(0,count).map(x=>({...x,sets:level==="Beginner"?"2":"3",reps:goal==="Get stronger"?"6":goal==="Improve fitness"?"12":"10"}));setExercises(picked);setSessionTitle(goal==="Build muscle"?"Muscle-building session":goal==="Get stronger"?"Strength session":"Balanced fitness session");setSuggestionSource("Smart suggestions");setMessage("A personalized starter plan is ready using your preferences. Review and adjust before starting.");}finally{setSuggesting(false);}};
 const startEdit=(set:{id:string;reps:number;weight_kg:number|null})=>{setEditingSet(set.id);setEditReps(String(set.reps));setEditLoad(set.weight_kg===null?"":String(set.weight_kg));};
 const saveSet=async()=>{if(!editingSet)return;const reps=Number(editReps),weight=editLoad.trim()===""?null:Number(editLoad);if(!Number.isInteger(reps)||reps<1||reps>1000||(weight!==null&&(!Number.isFinite(weight)||weight<0||weight>1000))){setMessage("Enter valid reps or duration and load.");return;}setHistoryBusy(editingSet);try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw Error("Not signed in");const {error}=await supabase.from("workout_sets").update({reps,weight_kg:weight}).eq("id",editingSet).eq("user_id",user.id);if(error)throw error;setEditingSet(null);await loadHistory();setMessage("Set updated.");}catch(e){console.error(e);setMessage("Could not update set.");}finally{setHistoryBusy(null);}};
 const deleteSet=async(id:string)=>{if(!window.confirm("Delete this set?"))return;setHistoryBusy(id);try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw Error("Not signed in");const {error}=await supabase.from("workout_sets").delete().eq("id",id).eq("user_id",user.id);if(error)throw error;await loadHistory();}catch(e){console.error(e);setMessage("Could not delete set.");}finally{setHistoryBusy(null);}};
 const deleteSession=async(id:string)=>{if(!window.confirm("Delete this workout and all its sets?"))return;setHistoryBusy(id);try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw Error("Not signed in");const delSets=await supabase.from("workout_sets").delete().eq("session_id",id).eq("user_id",user.id);if(delSets.error)throw delSets.error;const delSession=await supabase.from("workout_sessions").delete().eq("id",id).eq("user_id",user.id);if(delSession.error)throw delSession.error;if(sessionId===id){setSessionId(null);setDone([]);}await loadHistory();}catch(e){console.error(e);setMessage("Could not delete workout.");await loadHistory();}finally{setHistoryBusy(null);}};
 const splitOptions:Record<string,{day:string;name:string;muscles:string[]|null}[]>={"Push / Pull / Legs":[{day:"Monday",name:"Push",muscles:["Chest","Shoulders","Arms"]},{day:"Tuesday",name:"Pull",muscles:["Back","Arms"]},{day:"Wednesday",name:"Legs",muscles:["Legs","Glutes","Core"]},{day:"Thursday",name:"Rest",muscles:null},{day:"Friday",name:"Push",muscles:["Chest","Shoulders","Arms"]},{day:"Saturday",name:"Pull",muscles:["Back","Arms"]},{day:"Sunday",name:"Rest",muscles:null}],"Upper / Lower":[{day:"Monday",name:"Upper",muscles:["Chest","Back","Shoulders","Arms"]},{day:"Tuesday",name:"Lower",muscles:["Legs","Glutes","Core"]},{day:"Wednesday",name:"Rest",muscles:null},{day:"Thursday",name:"Upper",muscles:["Chest","Back","Shoulders","Arms"]},{day:"Friday",name:"Lower",muscles:["Legs","Glutes","Core"]},{day:"Saturday",name:"Rest",muscles:null},{day:"Sunday",name:"Rest",muscles:null}],"Full Body 3x":[{day:"Monday",name:"Full Body",muscles:["Chest","Back","Legs","Shoulders","Core"]},{day:"Tuesday",name:"Rest",muscles:null},{day:"Wednesday",name:"Full Body",muscles:["Chest","Back","Legs","Shoulders","Core"]},{day:"Thursday",name:"Rest",muscles:null},{day:"Friday",name:"Full Body",muscles:["Chest","Back","Legs","Shoulders","Core"]},{day:"Saturday",name:"Rest",muscles:null},{day:"Sunday",name:"Rest",muscles:null}],"Four-day Upper / Lower":[{day:"Monday",name:"Upper",muscles:["Chest","Back","Shoulders","Arms"]},{day:"Tuesday",name:"Lower",muscles:["Legs","Glutes","Core"]},{day:"Wednesday",name:"Rest",muscles:null},{day:"Thursday",name:"Upper",muscles:["Chest","Back","Shoulders","Arms"]},{day:"Friday",name:"Lower",muscles:["Legs","Glutes","Core"]},{day:"Saturday",name:"Rest",muscles:null},{day:"Sunday",name:"Rest",muscles:null}]};
 const applySplit=()=>{const plan:Record<string,string>={};for(const day of splitOptions[split])plan[day.day]=day.name;setWeeklyPlan(plan);setMessage(split+" weekly schedule applied. You can customize each day.");};
 const loadPlanDay=(day:string)=>{const label=weeklyPlan[day];if(!label||label==="Rest"){setMessage(day+" is a recovery day. No workout loaded.");return;}const config=splitOptions[split].find(x=>x.day===day);const muscles=config?.muscles||[];const picked=exerciseLibrary.filter(x=>muscles.includes(x.muscle)&& (equipment.includes(x.equipment)||x.equipment==="Bodyweight")).slice(0,6).map(x=>({...x}));setExercises(picked);setSessionTitle(day+" · "+label);setSessionId(null);setDone([]);setMessage(day+" "+label+" workout loaded. Review and customize before logging.");setExpanded(0);};
 const muscles=["All","Chest","Back","Shoulders","Arms","Legs","Core","Glutes"];
 return <><Heading eyebrow="TRAINING / WORKOUT BUILDER" title={<>Build a session that <em>fits.</em></>} description="Your plan, your equipment, your pace." action={<span className="pill"><span className="live-dot"/> TRAINING</span>}/>
 <section className="builder-hero"><div><span className="eyebrow">WORKOUT IN PROGRESS</span><input className="builder-title-input" aria-label="Workout name" maxLength={60} value={sessionTitle} onChange={e=>setSessionTitle(e.target.value)} placeholder="Name your workout"/><p>{exercises.length} exercises · {exercises.reduce((n,x)=>n+Number(x.sets||0),0)} planned sets · {done.length} logged</p></div><div className="builder-hero-actions"><button type="button" className="builder-button secondary" onClick={()=>{setExercises([]);setSessionId(null);setDone([]);setSessionTitle("New workout");setMessage("Started a blank workout.");}}>New blank</button><button type="button" className="builder-button" onClick={()=>setShowPersonalize(v=>!v)}><Sparkles size={15}/> Personalize</button></div></section>
 <section className="builder-preferences"><button type="button" className="builder-section-toggle" onClick={()=>setShowPersonalize(v=>!v)}><span><b>Training preferences</b><small>Goal, experience, equipment and session length</small></span><ChevronDown size={18} className={showPersonalize?"rotated":""}/></button>{showPersonalize&&<div className="builder-preference-grid"><label>Primary goal<select value={goal} onChange={e=>setGoal(e.target.value)}><option>Build muscle</option><option>Get stronger</option><option>Improve fitness</option><option>General health</option></select></label><label>Experience<select value={level} onChange={e=>setLevel(e.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label><label>Session length<select value={duration} onChange={e=>setDuration(e.target.value)}><option value="20">20 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="75">75 minutes</option></select></label><div className="builder-equipment"><span>Available equipment</span><div>{["Dumbbells","Barbell","Machine","Cable","Bodyweight"].map(item=><button type="button" key={item} className={equipment.includes(item)?"chosen":""} onClick={()=>setEquipment(old=>old.includes(item)?old.filter(x=>x!==item):[...old,item])}>{item}</button>)}</div></div><button type="button" className="builder-button ai-generate" disabled={suggesting||equipment.length===0} onClick={()=>void recommend()}>{suggesting?<><Activity size={15}/> Building your plan…</>:<><Sparkles size={15}/> Generate my workout</>}</button><p className="builder-note">Suggestions adapt to your selected goal, experience, equipment and time. Review every exercise before logging.</p></div>}</section>
 <section className="builder-panel weekly-planner"><button type="button" className="builder-section-toggle" onClick={()=>setShowPlanner(v=>!v)}><span><b>Weekly routine planner</b><small>Choose a split, assign training and recovery days</small></span><ChevronDown size={18} className={showPlanner?"rotated":""}/></button>{showPlanner&&<div className="weekly-planner-body"><label className="weekly-split-label">Training split<select value={split} onChange={e=>setSplit(e.target.value)}>{Object.keys(splitOptions).map(x=><option key={x}>{x}</option>)}</select></label><button className="builder-button" type="button" onClick={applySplit}>Apply weekly schedule</button><div className="weekly-days">{["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map(day=><div className="weekly-day" key={day}><b>{day}</b><select aria-label={day+" routine"} value={weeklyPlan[day]||"Rest"} onChange={e=>setWeeklyPlan(old=>({...old,[day]:e.target.value}))}><option>Rest</option><option>Push</option><option>Pull</option><option>Legs</option><option>Upper</option><option>Lower</option><option>Full Body</option><option>Cardio / Mobility</option></select><button className="builder-button secondary" type="button" disabled={!weeklyPlan[day]||weeklyPlan[day]==="Rest"} onClick={()=>loadPlanDay(day)}>Load</button></div>)}</div><p className="builder-note">Rest days are intentional. Adjust the schedule to your availability and allow recovery between demanding sessions. Schedule is saved on this device.</p></div>}</section>
 <div className="builder-toolbar"><div><span className="eyebrow">YOUR SESSION</span><h3>Exercise plan</h3><small className="builder-note">{sessionId?"Active workout · saved sets stay in this session":"Plan ready · logging an exercise starts a new session"}</small></div><div className="builder-toolbar-actions">{sessionId&&<button className="builder-button secondary" type="button" onClick={()=>{if(!window.confirm("Finish this workout session? Your saved sets will remain in history."))return;setSessionId(null);setDone([]);setMessage("Workout session finished. Your next logged workout will start a new session.");}}>Finish session</button>}<button className="builder-button secondary" type="button" onClick={()=>setShowTemplates(v=>!v)}>My routines</button><button className="builder-button" type="button" onClick={()=>setShowLibrary(v=>!v)}><Plus size={15}/> Add exercise</button></div></div>
 {showTemplates&&<section className="builder-panel"><div className="builder-panel-head"><b>Saved routines</b><button type="button" className="builder-icon" onClick={()=>setShowTemplates(false)}><X size={16}/></button></div><div className="builder-save-template"><input aria-label="Routine name" placeholder="Name this routine" value={templateName} onChange={e=>setTemplateName(e.target.value)}/><button type="button" className="builder-button" disabled={!exercises.length||!templateName.trim()} onClick={()=>{setTemplates(old=>[...old,{name:templateName.trim(),exercises:exercises.map(x=>({...x}))}]);setTemplateName("");setMessage("Routine saved on this device.");}}>Save current</button></div>{templates.length===0?<p className="builder-note">Save a routine to reuse it later on this device.</p>:templates.map((t,i)=><div className="builder-template-row" key={t.name+i}><button type="button" onClick={()=>{setExercises(t.exercises.map(x=>({...x})));setSessionTitle(t.name);setDone([]);setSessionId(null);setShowTemplates(false);}}><b>{t.name}</b><small>{t.exercises.length} exercises</small></button><button className="builder-icon danger" type="button" onClick={()=>setTemplates(old=>old.filter((_,j)=>j!==i))}><X size={15}/></button></div>)}</section>}
 {showLibrary&&<section className="builder-panel"><div className="builder-panel-head"><div><b>Exercise library</b><small>Search by name or filter by muscle group</small></div><button type="button" className="builder-icon" onClick={()=>setShowLibrary(false)}><X size={16}/></button></div><input className="builder-search" placeholder="Search exercises…" value={search} onChange={e=>setSearch(e.target.value)}/><div className="builder-filters">{muscles.map(m=><button key={m} type="button" className={muscleFilter===m?"selected":""} onClick={()=>setMuscleFilter(m)}>{m}</button>)}</div><div className="builder-library-list">{filtered.map(x=><div className="builder-library-item" key={x.name}><span><b>{x.name}</b><small>{x.muscle} · {x.equipment}</small></span><button className="builder-icon add" type="button" aria-label={"Add "+x.name} onClick={()=>addExercise(x)}><Plus size={17}/></button></div>)}</div><div className="builder-custom"><b>Create custom exercise</b><div className="builder-custom-row"><input placeholder="Exercise name" value={customName} onChange={e=>setCustomName(e.target.value)}/><select value={customMuscle} onChange={e=>setCustomMuscle(e.target.value)}>{muscles.filter(x=>x!=="All").map(x=><option key={x}>{x}</option>)}</select></div><button className="builder-button secondary" type="button" disabled={!customName.trim()} onClick={()=>{const custom={name:customName.trim(),muscle:customMuscle,equipment:"Custom",kind:"weighted" as const,sets:"3",reps:"10",weight:""};setCustomLibrary(old=>old.some(x=>x.name.toLowerCase()===custom.name.toLowerCase())?old:[...old,custom]);addExercise(custom);setCustomName("");}}>Add custom exercise</button></div></section>}
 {exercises.length===0?<section className="builder-empty"><Dumbbell size={26}/><h3>Your workout starts here</h3><p>Add exercises from the library or generate a plan that matches your preferences.</p><button type="button" className="builder-button" onClick={()=>setShowLibrary(true)}><Plus size={15}/> Browse exercises</button></section>:<div className="builder-exercise-list">{exercises.map((x,i)=><article className="builder-exercise" key={x.name+i}><button type="button" className="builder-exercise-head" onClick={()=>setExpanded(expanded===i?null:i)}><span className="builder-exercise-number">{String(i+1).padStart(2,"0")}</span><span className="builder-exercise-title"><b>{x.name}</b><small>{x.muscle} · {x.equipment} · {x.sets} sets × {x.reps} {x.kind==="timed"?"sec":"reps"}</small></span><span className="builder-exercise-status">{done.includes(x.name)?<Check size={17}/>:null}<ChevronDown size={17} className={expanded===i?"rotated":""}/></span></button>{expanded===i&&<div className="builder-exercise-body"><div className="builder-edit-grid"><label>Sets<input type="number" min="1" max="10" value={x.sets} onChange={e=>updateExercise(i,"sets",e.target.value)}/></label><label>{x.kind==="timed"?"Seconds":"Reps per set"}<input type="number" min="1" max="1000" value={x.reps} onChange={e=>updateExercise(i,"reps",e.target.value)}/></label>{x.kind==="weighted"&&<label>Load (kg)<input type="number" min="0" step="0.25" placeholder="Optional" value={x.weight} onChange={e=>updateExercise(i,"weight",e.target.value)}/></label>}</div><div className="builder-exercise-actions"><button type="button" className="builder-button ghost" disabled={i===0} onClick={()=>setExercises(old=>{const next=[...old];[next[i-1],next[i]]=[next[i],next[i-1]];return next;})}>Move up</button><button type="button" className="builder-button ghost" disabled={i===exercises.length-1} onClick={()=>setExercises(old=>{const next=[...old];[next[i+1],next[i]]=[next[i],next[i+1]];return next;})}>Move down</button><button type="button" className="builder-button secondary" disabled={saving!==null} onClick={()=>void saveExercise(x)}>{saving===x.name?"Saving…":done.includes(x.name)?"Log another group":"Log exercise"} <Check size={14}/></button><button type="button" className="builder-button ghost" onClick={()=>removeExercise(i)}>Remove</button></div></div>}</article>)}</div>}
 {suggestionSource&&<p className="builder-note">{suggestionSource==="AI personalized"?"AI-generated from your selected preferences.":"Smart offline fallback — no AI provider is configured yet."} Your approval is required before training.</p>}
 {message&&<p className="food-form-message builder-message" role="status">{message}</p>}
 <section className="builder-history"><div className="builder-toolbar"><div><span className="eyebrow">YOUR TRAINING DATA</span><h3>Recent sessions</h3></div><button type="button" className="builder-icon" aria-label="Refresh workout history" onClick={()=>void loadHistory()}><Activity size={16}/></button></div>{historyLoading?<div className="builder-empty">Loading sessions…</div>:history.length===0?<div className="builder-empty">Your saved sessions will appear here after your first logged exercise.</div>:history.map(session=><article className="builder-history-card" key={session.id}><div className="builder-history-head"><div><b>{session.title||"Workout"}</b><small>{new Date(session.started_at).toLocaleString("en-PH",{dateStyle:"medium",timeStyle:"short"})} · {session.sets.length} sets</small></div><button className="builder-button danger" type="button" disabled={historyBusy!==null} onClick={()=>void deleteSession(session.id)}>Delete session</button></div>{session.sets.map(set=><div className="builder-history-set" key={set.id}>{editingSet===set.id?<><label>Reps<input type="number" value={editReps} onChange={e=>setEditReps(e.target.value)}/></label><label>Load (kg)<input type="number" value={editLoad} onChange={e=>setEditLoad(e.target.value)}/></label><button type="button" className="builder-button" disabled={historyBusy!==null} onClick={()=>void saveSet()}>Save</button></>:<><span>{set.exercise_name} · Set {set.set_number} · {set.reps} reps · {set.weight_kg===null?"No load":set.weight_kg+" kg"}</span><button type="button" className="builder-button secondary" onClick={()=>startEdit(set)}>Edit</button><button type="button" className="builder-button danger" disabled={historyBusy!==null} onClick={()=>void deleteSet(set.id)}>Delete</button></>}</div>)}</article>)}{historyHasMore&&<button type="button" className="builder-button secondary" disabled={historyLoading} onClick={()=>void loadHistory(false)}>{historyLoading?"Loading older sessions…":"Load older sessions"}</button>}</section>
 </>;
}
function Nutrition(p:{protein:number;calories:number;water:number;carbs:number;fat:number;calorieGoal:number;proteinGoal:number;carbGoal:number;fatGoal:number;setCalorieGoal:(n:number)=>void;setProteinGoal:(n:number)=>void;setCarbGoal:(n:number)=>void;setFatGoal:(n:number)=>void;setWater:(n:number)=>void;setProtein:(fn:(v:number)=>number)=>void;setCalories:(fn:(v:number)=>number)=>void;setCarbs:(fn:(v:number)=>number)=>void;setFat:(fn:(v:number)=>number)=>void;entries:FoodEntry[];setEntries:(fn:(v:FoodEntry[])=>FoodEntry[])=>void;addLog:(l:string,a:number,u:string)=>void}){
 const [foodName,setFoodName]=useState("");
 const [mealType,setMealType]=useState("lunch");
 const [serving,setServing]=useState("1 serving");
 const [kcal,setKcal]=useState("");
 const [protein,setProteinInput]=useState("");
 const [carbs,setCarbsInput]=useState("");
 const [fat,setFatInput]=useState("");
 const [saving,setSaving]=useState(false);
 const [formMessage,setFormMessage]=useState("");
 const [editing,setEditing]=useState<string|null>(null);
 const [weekRows,setWeekRows]=useState<{day:string;date:string;calories:number;protein:number;carbs:number;fat:number;entries:number}[]>([]);
 const [weekLoading,setWeekLoading]=useState(true);const [favorites,setFavorites]=useState<FoodEntry[]>([]);const [favoritesOwner,setFavoritesOwner]=useState<string|null>(null);
 const [historyDate,setHistoryDate]=useState(()=>{const date=new Date();date.setDate(date.getDate()-1);return localDayKey(date);});const [historyEntries,setHistoryEntries]=useState<FoodEntry[]>([]);const [historyLoading,setHistoryLoading]=useState(false);const [historyLoadingMore,setHistoryLoadingMore]=useState(false);const [historyHasMore,setHistoryHasMore]=useState(false);const [historyError,setHistoryError]=useState("");const [historyMealFilter,setHistoryMealFilter]=useState("all");
 const visibleHistoryEntries=historyEntries.filter(entry=>historyMealFilter==="all"||entry.meal_type===historyMealFilter);
 useEffect(()=>{
  let active=true;
  (async()=>{
   try{
    const {data:{user},error}=await createClient().auth.getUser();
    if(error)throw error;
    if(!user)return;
    const key="fitledger-favorite-meals:"+user.id;
    if(active)setFavoritesOwner(user.id);
    const raw=localStorage.getItem(key);
    if(raw){const parsed=JSON.parse(raw);if(active&&Array.isArray(parsed))setFavorites(parsed);}
   }catch(error){console.warn("Quick meal restore failed",error);}
  })();
  return()=>{active=false;};
 },[]);
 useEffect(()=>{let active=true;(async()=>{try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user){if(active)setWeekRows([]);return;}const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-6);const {data,error}=await supabase.from("food_entries").select("logged_at,calories,protein_g,carbs_g,fat_g").eq("user_id",user.id).gte("logged_at",from.toISOString()).order("logged_at",{ascending:true});if(error)throw error;const days=new Map<string,{day:string;date:string;calories:number;protein:number;carbs:number;fat:number;entries:number}>();for(let offset=6;offset>=0;offset--){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-offset);const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");days.set(key,{day:d.toLocaleDateString("en-PH",{weekday:"short"}),date:d.toLocaleDateString("en-PH",{month:"short",day:"numeric"}),calories:0,protein:0,carbs:0,fat:0,entries:0});}for(const row of data||[]){const d=new Date(row.logged_at);const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");const item=days.get(key);if(item){item.calories+=Number(row.calories||0);item.protein+=Number(row.protein_g||0);item.carbs+=Number(row.carbs_g||0);item.fat+=Number(row.fat_g||0);item.entries++;}}if(active)setWeekRows(Array.from(days.values()));}catch(error){console.error("Nutrition history load failed",error);}finally{if(active)setWeekLoading(false);}})();return()=>{active=false;};},[]);

 useEffect(()=>{let active=true;setHistoryEntries([]);setHistoryHasMore(false);(async()=>{setHistoryLoading(true);setHistoryError("");try{const supabase=createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!user){if(active)setHistoryEntries([]);return;}const [year,month,day]=historyDate.split("-").map(Number);const from=new Date(year,month-1,day);const to=new Date(year,month-1,day+1);const {data,error}=await supabase.from("food_entries").select("id,food_name,serving_description,meal_type,calories,protein_g,carbs_g,fat_g,logged_at").eq("user_id",user.id).gte("logged_at",from.toISOString()).lt("logged_at",to.toISOString()).order("logged_at",{ascending:false}).order("id",{ascending:false}).range(0,24);if(error)throw error;if(active){const rows=(data||[]) as FoodEntry[];setHistoryEntries(rows);setHistoryHasMore(rows.length===25);}}catch(error){console.error("Food date history load failed",error);if(active)setHistoryError("Food history could not be loaded. Check your connection and try again.");}finally{if(active)setHistoryLoading(false);}})();return()=>{active=false;}},[historyDate]);
 const loadMoreFoodHistory=async()=>{if(historyLoadingMore||!historyHasMore)return;setHistoryLoadingMore(true);setHistoryError("");try{const supabase=createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!user)throw new Error("Sign in to view food history.");const [year,month,day]=historyDate.split("-").map(Number);const from=new Date(year,month-1,day);const to=new Date(year,month-1,day+1);const start=historyEntries.length;const {data,error}=await supabase.from("food_entries").select("id,food_name,serving_description,meal_type,calories,protein_g,carbs_g,fat_g,logged_at").eq("user_id",user.id).gte("logged_at",from.toISOString()).lt("logged_at",to.toISOString()).order("logged_at",{ascending:false}).order("id",{ascending:false}).range(start,start+24);if(error)throw error;const rows=(data||[]) as FoodEntry[];setHistoryEntries(v=>[...v,...rows]);setHistoryHasMore(rows.length===25);}catch(error){console.error("More food history load failed",error);setHistoryError("More food entries could not be loaded. Try again.");}finally{setHistoryLoadingMore(false);}};
 const saveFavorite=(entry:FoodEntry)=>{if(!favoritesOwner){setFormMessage("Your account is still loading. Try saving this quick meal again in a moment.");return;}const next=[entry,...favorites.filter(x=>x.food_name.toLowerCase()!==entry.food_name.toLowerCase())].slice(0,12);try{localStorage.setItem("fitledger-favorite-meals:"+favoritesOwner,JSON.stringify(next));}catch{setFormMessage("Could not save this quick meal on the device.");return;}setFavorites(next);setFormMessage(entry.food_name+" saved to quick meals.");};
 const applyFavorite=(entry:FoodEntry)=>{setEditing(null);setFoodName(entry.food_name);setServing(entry.serving_description);setMealType(entry.meal_type);setKcal(String(entry.calories));setProteinInput(String(entry.protein_g));setCarbsInput(String(entry.carbs_g));setFatInput(String(entry.fat_g));setFormMessage(entry.food_name+" loaded. Review the serving and values before saving.");};
 const removeFavorite=(entry:FoodEntry)=>{if(!favoritesOwner)return;const next=favorites.filter(item=>item.food_name.toLowerCase()!==entry.food_name.toLowerCase());setFavorites(next);try{localStorage.setItem("fitledger-favorite-meals:"+favoritesOwner,JSON.stringify(next));}catch{setFormMessage("Could not update quick meals on this device.");}};
 const deleteFood=async(entry:FoodEntry)=>{
  if(!window.confirm(`Delete "${entry.food_name}" from today's diary?`))return;
  setFormMessage("");
  try{
   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();
   if(!user){setFormMessage("Sign in to manage your food diary.");return;}
   const {error}=await supabase.from("food_entries").delete().eq("id",entry.id).eq("user_id",user.id);
   if(error)throw error;
   p.setEntries(v=>v.filter(x=>x.id!==entry.id));
   setHistoryEntries(v=>v.filter(x=>x.id!==entry.id));
   p.setCalories(v=>Math.max(0,v-Number(entry.calories)));
   p.setProtein(v=>Math.max(0,v-Number(entry.protein_g)));
   p.setCarbs(v=>Math.max(0,v-Number(entry.carbs_g)));
   p.setFat(v=>Math.max(0,v-Number(entry.fat_g)));
   if(editing===entry.id){setEditing(null);setFoodName("");setServing("1 serving");setKcal("");setProteinInput("");setCarbsInput("");setFatInput("");}
   setFormMessage("Food entry deleted.");
  }catch(error){console.error("Food delete failed",error);setFormMessage("Could not delete this entry. Please try again.");}
 };
 const submitFood=async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();setFormMessage("");
  const values=[kcal,protein||"0",carbs||"0",fat||"0"].map(Number);
  if(!foodName.trim()||!serving.trim()||!Number.isFinite(values[0])||values.some(v=>v<0)||values[0]>5000||values.slice(1).some(v=>v>500)){setFormMessage("Check the food name, serving and nutrition values.");return;}
  setSaving(true);
  try{
   if(editing){const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user){setFormMessage("Sign in to update your diary.");return;}const current=p.entries.find(x=>x.id===editing);if(!current){setFormMessage("This entry is no longer available.");return;}const patch={food_name:foodName.trim(),serving_description:serving.trim(),meal_type:mealType,calories:values[0],protein_g:values[1],carbs_g:values[2],fat_g:values[3]};const {data:updated,error}=await supabase.from("food_entries").update(patch).eq("id",editing).eq("user_id",user.id).select("id,food_name,serving_description,meal_type,calories,protein_g,carbs_g,fat_g,logged_at").single();if(error||!updated){setFormMessage("Could not update this entry. Try again.");return;}p.setEntries(v=>v.map(x=>x.id===editing?updated as FoodEntry:x));if(historyDate===localDayKey(new Date(updated.logged_at)))setHistoryEntries(v=>v.map(x=>x.id===editing?updated as FoodEntry:x));p.setCalories(v=>Math.max(0,v-Number(current.calories)+values[0]));p.setProtein(v=>Math.max(0,v-Number(current.protein_g)+values[1]));p.setCarbs(v=>Math.max(0,v-Number(current.carbs_g)+values[2]));p.setFat(v=>Math.max(0,v-Number(current.fat_g)+values[3]));setEditing(null);setFoodName("");setServing("1 serving");setKcal("");setProteinInput("");setCarbsInput("");setFatInput("");setFormMessage("Food entry updated.");return;}

   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();
   if(!user){setFormMessage("Sign in to save food to your diary.");return;}
   const {data:savedFood,error}=await supabase.from("food_entries").insert({user_id:user.id,food_name:foodName.trim(),serving_description:serving.trim(),calories:values[0],protein_g:values[1],carbs_g:values[2],fat_g:values[3],meal_type:mealType}).select("id,food_name,serving_description,meal_type,calories,protein_g,carbs_g,fat_g,logged_at").single();
   if(error){setFormMessage("Could not save this entry. Please try again.");console.error("Food save failed",error);return;}
   if(savedFood){p.setEntries(v=>[savedFood as FoodEntry,...v]);if(historyDate===localDayKey(new Date(savedFood.logged_at)))setHistoryEntries(v=>[savedFood as FoodEntry,...v]);} p.setCalories(v=>v+values[0]);p.setProtein(v=>v+values[1]);p.setCarbs(v=>v+values[2]);p.setFat(v=>v+values[3]);
   p.addLog(foodName.trim(),values[0],"kcal");
   setFoodName("");setServing("1 serving");setKcal("");setProteinInput("");setCarbsInput("");setFatInput("");setFormMessage("Saved to your food diary.");
  }catch(error){console.error("Food save failed",error);setFormMessage("Something went wrong. Please try again.");}
  finally{setSaving(false);}
 };
 return <><Heading eyebrow="NUTRITION / DAILY INTAKE" title={<>Fuel your <em>day.</em></>} description="Log what you actually eat. Adjust portions and targets to fit your routine."/><div className="nutrition-hero"><div><div className="eyebrow">ENERGY LOGGED TODAY</div><div className="big-number">{p.calories.toLocaleString()} <small>kcal</small></div><span className="muted">Only entries you add are counted here</span><div className="wide-track"><span style={{width:(p.calorieGoal>0?Math.min(100,p.calories/p.calorieGoal*100):0)+"%"}}/></div><small className="nutrition-guide-note">Set an optional target below; no calorie target is assumed.</small></div><div className="macro-rings"><Ring value={p.proteinGoal>0?Math.min(100,Math.round(p.protein/p.proteinGoal*100)):0} label="Protein" sub={p.protein+" g logged"}/><Ring value={p.carbGoal>0?Math.min(100,Math.round(p.carbs/p.carbGoal*100)):0} label="Carbs" sub={p.carbs+" g logged"} color="blue"/><Ring value={p.fatGoal>0?Math.min(100,Math.round(p.fat/p.fatGoal*100)):0} label="Fat" sub={p.fat+" g logged"} color="orange"/></div></div>
 <details className="nutrition-targets"><summary>Personalize your daily targets <span>Optional · editable anytime</span></summary><div className="nutrition-target-grid"><label>Calories (kcal)<input type="number" min="0" max="10000" value={p.calorieGoal||""} placeholder="Not set" onChange={e=>p.setCalorieGoal(Math.max(0,Number(e.target.value)||0))}/></label><label>Protein (g)<input type="number" min="0" max="1000" value={p.proteinGoal||""} placeholder="Not set" onChange={e=>p.setProteinGoal(Math.max(0,Number(e.target.value)||0))}/></label><label>Carbs (g)<input type="number" min="0" max="1500" value={p.carbGoal||""} placeholder="Not set" onChange={e=>p.setCarbGoal(Math.max(0,Number(e.target.value)||0))}/></label><label>Fat (g)<input type="number" min="0" max="1000" value={p.fatGoal||""} placeholder="Not set" onChange={e=>p.setFatGoal(Math.max(0,Number(e.target.value)||0))}/></label></div><p>Targets are your own tracking preferences, not medical recommendations. Leave a field blank to track intake without a target.</p></details><div className="section-heading"><div><div className="eyebrow">LAST 7 DAYS</div><h3>Nutrition history</h3></div><span className="subtle-label">SAVED ENTRIES</span></div>{weekLoading?<div className="panel-card empty-state">Loading your weekly nutrition…</div>:<div className="panel-card metric-history">{weekRows.map(row=><div className="activity-row" key={row.date}><span className="activity-mark"><CalendarDays size={14}/></span><span><b>{row.day} · {row.date}</b><small>{row.entries} food entries · {Math.round(row.protein)} g protein</small></span><strong>{Math.round(row.calories).toLocaleString()} kcal</strong></div>)}<p className="nutrition-guide-note">Only meals saved in your diary are included. Blank days mean no entries were recorded, not zero food intake.</p></div>}<div className="section-heading history-section-heading"><div><div className="eyebrow">FOOD DIARY ARCHIVE</div><h3>Browse a saved day</h3></div><div className="history-filter-controls"><label className="history-date-control">Select date<input type="date" value={historyDate} max={localDayKey(new Date())} onChange={e=>{if(e.target.value)setHistoryDate(e.target.value);}}/></label><label className="history-date-control">Meal type<select value={historyMealFilter} onChange={e=>setHistoryMealFilter(e.target.value)}><option value="all">All meals</option>{Array.from(new Set(historyEntries.map(entry=>entry.meal_type).filter(Boolean))).sort().map(meal=><option key={meal} value={meal}>{meal}</option>)}</select></label></div></div>{historyLoading?<div className="panel-card empty-state" role="status">Loading food entries…</div>:historyError?<div className="panel-card empty-state" role="alert">{historyError}</div>:historyEntries.length===0?<div className="panel-card empty-state"><b>No food entries on this date</b><span>Choose another date to browse your saved diary. Empty days are not treated as zero intake.</span></div>:visibleHistoryEntries.length===0?<div className="panel-card empty-state"><b>No matching meals</b><span>Try another meal type or choose All meals.</span></div>:<div className="panel-card food-history-list">{visibleHistoryEntries.map(entry=><div className="activity-row" key={entry.id}><span className="activity-mark"><Utensils size={14}/></span><span><b>{entry.food_name}</b><small>{entry.meal_type} · {entry.serving_description}</small></span><strong>{Math.round(Number(entry.calories))} kcal</strong><span className="history-macros">{Math.round(Number(entry.protein_g))}P · {Math.round(Number(entry.carbs_g))}C · {Math.round(Number(entry.fat_g))}F</span></div>)}</div>}{historyHasMore&&<div className="history-load-more"><button type="button" className="secondary-action" onClick={()=>void loadMoreFoodHistory()} disabled={historyLoadingMore}>{historyLoadingMore?"Loading…":"Load older food entries"} <ArrowRight size={14}/></button></div>}<div className="section-heading"><div><div className="eyebrow">YOUR FOOD DIARY</div><h3>Today’s entries</h3></div><span className="subtle-label">{p.entries.length} LOGGED</span></div>{p.entries.length===0?<div className="panel-card empty-state"><b>No meals logged today</b><span>Add your first meal below. Your totals will update from saved entries.</span></div>:<div className="panel-card food-history-list">{p.entries.map(entry=><div className="activity-row" key={entry.id}><span className="activity-mark"><Utensils size={14}/></span><span><b>{entry.food_name}</b><small>{entry.meal_type} · {entry.serving_description}</small></span><strong>{Number(entry.calories).toLocaleString()} kcal</strong><button type="button" className="icon-btn" aria-label={"Save "+entry.food_name+" as quick meal"} onClick={()=>saveFavorite(entry)}><Zap size={14}/></button><button type="button" className="icon-btn" aria-label={"Edit "+entry.food_name} onClick={()=>{setEditing(entry.id);setFoodName(entry.food_name);setServing(entry.serving_description);setMealType(entry.meal_type);setKcal(String(entry.calories));setProteinInput(String(entry.protein_g));setCarbsInput(String(entry.carbs_g));setFatInput(String(entry.fat_g));setFormMessage("Editing "+entry.food_name);}}><Settings2 size={14}/></button><button type="button" className="icon-btn" aria-label={"Delete "+entry.food_name} onClick={()=>void deleteFood(entry)}><X size={14}/></button></div>)}</div>}{favorites.length>0&&<><div className="section-heading"><div><div className="eyebrow">YOUR SHORTLIST</div><h3>Quick meals</h3></div><span className="subtle-label">{favorites.length} SAVED</span></div><div className="quick-meal-grid">{favorites.map(entry=><div className="quick-meal-card" key={entry.food_name.toLowerCase()}><button type="button" className="quick-meal-use" onClick={()=>applyFavorite(entry)}><b>{entry.food_name}</b><small>{entry.serving_description} · {Math.round(Number(entry.calories))} kcal</small><span>Load into meal form <ArrowRight size={13}/></span></button><button type="button" className="icon-btn quick-meal-remove" aria-label={"Remove "+entry.food_name+" from quick meals"} onClick={()=>removeFavorite(entry)}><X size={14}/></button></div>)}</div></>}<div className="section-heading"><div><div className="eyebrow">{editing?"EDIT FOOD ENTRY":"ADD A MEAL"}</div><h3>{editing?"Update your entry":"Log what you ate"}</h3></div></div>
 <form className="food-entry-form" onSubmit={submitFood}>
  <label>Food or meal<input value={foodName} onChange={e=>setFoodName(e.target.value)} placeholder="e.g. Chicken adobo" required maxLength={100}/></label>
  <div className="food-form-grid"><label>Meal<select value={mealType} onChange={e=>setMealType(e.target.value)}><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option></select></label><label>Serving<input value={serving} onChange={e=>setServing(e.target.value)} placeholder="e.g. 100 g" required maxLength={60}/></label></div>
  <div className="food-form-grid four"><label>Calories (kcal)<input type="number" min="0" max="5000" step="1" inputMode="numeric" value={kcal} onChange={e=>setKcal(e.target.value)} placeholder="Required" required/></label><label>Protein (g)<input type="number" min="0" max="500" step="0.1" inputMode="decimal" value={protein} onChange={e=>setProteinInput(e.target.value)} placeholder="0"/></label><label>Carbs (g)<input type="number" min="0" max="500" step="0.1" inputMode="decimal" value={carbs} onChange={e=>setCarbsInput(e.target.value)} placeholder="0"/></label><label>Fat (g)<input type="number" min="0" max="500" step="0.1" inputMode="decimal" value={fat} onChange={e=>setFatInput(e.target.value)} placeholder="0"/></label></div>
  {formMessage&&<p className="food-form-message" role="status">{formMessage}</p>}
  <button className="food-save-btn" type="submit" disabled={saving}>{saving?"Saving…":editing?"Update entry":"Add to diary"} <Plus size={16}/></button>
 </form>
 <div className="meal-media-card"><div className="meal-media-image" role="img" aria-label="Filipino-style chicken adobo, tofu, egg and rice meal"/><div className="meal-media-copy"><div className="eyebrow">MEAL INSPIRATION · OPTIONAL</div><h3>Filipino meals that fit a student budget</h3><p>Explore practical meal ideas. Portions, prices and nutrition vary—use your own serving details when logging.</p><div className="meal-media-links"><a href="https://www.youtube.com/watch?v=2QM9Q8EPYTI" target="_blank" rel="noreferrer">Watch budget Filipino recipes <ArrowRight size={14}/></a><a href="https://www.pexels.com/photo/healthy-meal-prep-with-rice-and-vegetables-30635714/" target="_blank" rel="noreferrer">Browse free meal-prep photography on Pexels</a></div></div></div>
 <div className="section-heading"><div><div className="eyebrow">HYDRATION</div><h3>Water check-in</h3></div><span className="subtle-label">{p.water} GLASSES LOGGED</span></div><div className="water-card"><div className="water-glasses">{Array.from({length:8},(_,i)=><button key={i} onClick={()=>p.setWater(i+1===p.water?i:i+1)} className={i<p.water?"glass filled-glass":"glass"} aria-label={`Set water total to ${i+1} ${i===0?"glass":"glasses"}`} aria-pressed={i<p.water}><span/></button>)}</div><span>Tap a glass to set your total. Your count resets each day.</span><button type="button" className="water-reset" onClick={()=>p.setWater(0)} disabled={p.water===0}>Reset today</button></div></>;
}
function Ring(p:{value:number;label:string;sub:string;color?:string}){return <div className="ring-wrap"><div className={`ring ${p.color||""}`} style={{"--progress":p.value+"%"} as React.CSSProperties}><div className="ring-inner"><strong>{p.value}%</strong></div></div><div><b>{p.label}</b><span>{p.sub}</span></div></div>;}
function Budget(p:{spent:number;entries:BudgetEntry[];setEntries:(fn:(v:BudgetEntry[])=>BudgetEntry[])=>void;setSpent:(fn:(v:number)=>number)=>void}){
 const [description,setDescription]=useState("");const [category,setCategory]=useState("Food");const [amount,setAmount]=useState("");const [saving,setSaving]=useState(false);const [message,setMessage]=useState("");
 const [historyDate,setHistoryDate]=useState(()=>localDayKey(new Date()));const [historyEntries,setHistoryEntries]=useState<BudgetEntry[]>([]);const [historyLoading,setHistoryLoading]=useState(false);const [historyLoadingMore,setHistoryLoadingMore]=useState(false);const [historyHasMore,setHistoryHasMore]=useState(false);const [historyError,setHistoryError]=useState("");const [historyCategoryFilter,setHistoryCategoryFilter]=useState("all");const [historyTypeFilter,setHistoryTypeFilter]=useState("all");
 const visibleHistoryEntries=historyEntries.filter(entry=>(historyCategoryFilter==="all"||entry.category===historyCategoryFilter)&&(historyTypeFilter==="all"||entry.entry_type===historyTypeFilter));
 const visibleExpenseTotal=visibleHistoryEntries.filter(entry=>entry.entry_type==="expense").reduce((sum,entry)=>sum+Number(entry.amount||0),0);
 useEffect(()=>{let active=true;setHistoryEntries([]);setHistoryHasMore(false);(async()=>{setHistoryLoading(true);setHistoryError("");try{const supabase=createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!user){if(active)setHistoryEntries([]);return;}const {data,error}=await supabase.from("budget_entries").select("id,entry_date,category,description,amount,entry_type").eq("user_id",user.id).eq("entry_date",historyDate).order("id",{ascending:false}).range(0,24);if(error)throw error;if(active){const rows=(data||[]) as BudgetEntry[];setHistoryEntries(rows);setHistoryHasMore(rows.length===25);}}catch(error){console.error("Budget date history load failed",error);if(active)setHistoryError("Spending history could not be loaded. Check your connection and try again.");}finally{if(active)setHistoryLoading(false);}})();return()=>{active=false;}},[historyDate]);
 const loadMoreBudgetHistory=async()=>{if(historyLoadingMore||!historyHasMore)return;setHistoryLoadingMore(true);setHistoryError("");try{const supabase=createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!user)throw new Error("Sign in to view spending history.");const start=historyEntries.length;const {data,error}=await supabase.from("budget_entries").select("id,entry_date,category,description,amount,entry_type").eq("user_id",user.id).eq("entry_date",historyDate).order("id",{ascending:false}).range(start,start+24);if(error)throw error;const rows=(data||[]) as BudgetEntry[];setHistoryEntries(v=>[...v,...rows]);setHistoryHasMore(rows.length===25);}catch(error){console.error("More budget history load failed",error);setHistoryError("More transactions could not be loaded. Try again.");}finally{setHistoryLoadingMore(false);}};
 const save=async(e:FormEvent)=>{e.preventDefault();const n=Number(amount);if(!Number.isFinite(n)||n<=0||n>100000){setMessage("Enter an amount above ₱0 and below ₱100,000.");return;}setSaving(true);setMessage("");try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user){setMessage("Please sign in again.");return;}const now=new Date();const entryDate=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");const {data,error}=await supabase.from("budget_entries").insert({user_id:user.id,entry_date:entryDate,category,description:description.trim()||category,amount:n,entry_type:"expense"}).select("id,entry_date,category,description,amount,entry_type").single();if(error||!data){setMessage("Could not save this expense. Try again.");return;}p.setEntries(v=>[data as BudgetEntry,...v]);if(historyDate===entryDate)setHistoryEntries(v=>[data as BudgetEntry,...v]);p.setSpent(v=>v+n);setAmount("");setDescription("");setMessage("Expense saved.");}catch(error){console.error("Budget save failed",error);setMessage("Something went wrong. Please check your connection and try again.");}finally{setSaving(false);}};
 const remove=async(entry:BudgetEntry)=>{
  if(!window.confirm(`Delete "${entry.description}" from ${entry.entry_date}?`))return;
  setMessage("");
  try{
   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();
   if(!user){setMessage("Please sign in again.");return;}
   const {error}=await supabase.from("budget_entries").delete().eq("id",entry.id).eq("user_id",user.id);
   if(error)throw error;
   setHistoryEntries(v=>v.filter(x=>x.id!==entry.id));
   if(entry.entry_date===localDayKey(new Date())){p.setEntries(v=>v.filter(x=>x.id!==entry.id));if(entry.entry_type==="expense")p.setSpent(v=>Math.max(0,v-Number(entry.amount)));}
   setMessage("Expense deleted.");
  }catch(error){console.error("Budget delete failed",error);setMessage("Could not delete this entry. Try again.");}
 };
 return <><Heading eyebrow="BUDGET / FOOD ALLOWANCE" title={<>Make every peso <em>count.</em></>} description="Record your actual spending. Set your own daily guide when you need one."/><div className="budget-hero"><div className="eyebrow">TODAY&apos;S RECORDED EXPENSES</div><div className="budget-amount">{money(p.spent)} <small>spent today</small></div><div className="budget-labels"><span>{p.entries.length} saved entries</span><span>Personal records</span></div></div><div className="section-heading"><div><div className="eyebrow">ADD AN EXPENSE</div><h3>Record a purchase</h3></div></div><form className="food-entry-form" onSubmit={save}><label>Description<input value={description} onChange={e=>setDescription(e.target.value)} placeholder="e.g. Lunch at canteen" maxLength={100}/></label><div className="food-form-grid"><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option>Food</option><option>Groceries</option><option>Transport</option><option>Fitness</option><option>Other</option></select></label><label>Amount (₱)<input type="number" min="0.01" max="100000" step="0.01" inputMode="decimal" required value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00"/></label></div>{message&&<p className="food-form-message" role="status">{message}</p>}<button className="food-save-btn" disabled={saving}>{saving?"Saving…":"Save expense"} <Plus size={15}/></button></form><div className="section-heading history-section-heading"><div><div className="eyebrow">SPENDING HISTORY</div><h3>Browse transactions by day</h3></div><div className="history-filter-controls"><label className="history-date-control">Select date<input type="date" value={historyDate} max={localDayKey(new Date())} onChange={e=>{if(e.target.value)setHistoryDate(e.target.value);}}/></label><label className="history-date-control">Category<select value={historyCategoryFilter} onChange={e=>setHistoryCategoryFilter(e.target.value)}><option value="all">All categories</option>{Array.from(new Set(historyEntries.map(entry=>entry.category).filter(Boolean))).sort().map(item=><option key={item} value={item}>{item}</option>)}</select></label><label className="history-date-control">Entry type<select value={historyTypeFilter} onChange={e=>setHistoryTypeFilter(e.target.value)}><option value="all">All entries</option><option value="expense">Expenses</option><option value="allowance">Allowance</option><option value="income">Income</option></select></label></div></div><div className="panel-card budget-history-summary"><span>Filtered expenses</span><strong>{historyLoading||historyError?"—":money(visibleExpenseTotal)}</strong><small>{historyLoading?"Loading…":historyError?"History unavailable":`${visibleHistoryEntries.length} of ${historyEntries.length} loaded transactions`}</small></div>{historyLoading?<div className="panel-card empty-state" role="status">Loading spending history…</div>:historyError?<div className="panel-card empty-state" role="alert">{historyError}</div>:historyEntries.length===0?<div className="panel-card empty-state"><b>No transactions on this date</b><span>Choose another date to review older spending. Empty days are not treated as zero spending.</span></div>:visibleHistoryEntries.length===0?<div className="panel-card empty-state"><b>No matching transactions</b><span>Adjust the category or entry type filter to see more results.</span></div>:<div className="panel-card budget-history">{visibleHistoryEntries.map(entry=><div className="activity-row" key={entry.id}><span className="activity-mark"><Wallet size={14}/></span><span><b>{entry.description}</b><small>{entry.category} · {entry.entry_type} · {entry.entry_date}</small></span><strong>{money(Number(entry.amount))}</strong><button type="button" className="icon-btn" aria-label={"Delete "+entry.description} onClick={()=>void remove(entry)}><X size={14}/></button></div>)}</div>}{historyHasMore&&<div className="history-load-more"><button type="button" className="secondary-action" onClick={()=>void loadMoreBudgetHistory()} disabled={historyLoadingMore}>{historyLoadingMore?"Loading…":"Load older transactions"} <ArrowRight size={14}/></button></div>}<div className="panel-card budget-tip"><div className="tip-icon"><Sparkles size={18}/></div><div><b>Affordable protein ideas</b><p>Eggs, monggo, tokwa, canned sardines and chicken portions are useful options to compare at your local market. Prices vary by store and season.</p></div></div></>;
}
function Progress(p:{weight:string;onSave:(v:string,waist?:number)=>Promise<boolean>;history:BodyMetric[];xp:number}){
 const [draft,setDraft]=useState(p.weight);const [waistDraft,setWaistDraft]=useState("");const [photos,setPhotos]=useState<{id:string;date:string;src:string}[]>([]);const [photoOwner,setPhotoOwner]=useState<string|null>(null);const [photoMessage,setPhotoMessage]=useState("");const [saving,setSaving]=useState(false);const [message,setMessage]=useState("");
 const [workouts,setWorkouts]=useState<{id:string;title:string|null;started_at:string}[]>([]);
 const [strengthRows,setStrengthRows]=useState<{exercise_name:string;weight_kg:number|null;reps:number;completed_at:string;session_id:string}[]>([]);
 const [activityLoading,setActivityLoading]=useState(true);const [activityError,setActivityError]=useState("");
 const [selectedExercise,setSelectedExercise]=useState("");const [nutritionWeek,setNutritionWeek]=useState<{calories:number;protein:number;loggedDays:number;entries:number}>({calories:0,protein:0,loggedDays:0,entries:0});
 const [lifetimeBests,setLifetimeBests]=useState<{exercise_name:string;weight_kg:number;reps:number;completed_at:string}[]>([]);const [lifetimeLoading,setLifetimeLoading]=useState(false);const [lifetimeLoaded,setLifetimeLoaded]=useState(false);const [lifetimeScanned,setLifetimeScanned]=useState(0);const [lifetimeError,setLifetimeError]=useState("");
 useEffect(()=>setDraft(p.weight),[p.weight]);
 useEffect(()=>{
  let active=true;
  (async()=>{
   try{
    const {data:{user},error}=await createClient().auth.getUser();
    if(error)throw error;
    if(!user)return;
    const key="fitledger-progress-photos:"+user.id;
    if(active)setPhotoOwner(user.id);
    const raw=localStorage.getItem(key);
    if(raw){const parsed=JSON.parse(raw);if(active&&Array.isArray(parsed))setPhotos(parsed);}
   }catch(error){console.warn("Progress photo restore failed",error);}
  })();
  return()=>{active=false;};
 },[]);
 useEffect(()=>{let active=true;(async()=>{setActivityLoading(true);setActivityError("");try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user){if(active){setWorkouts([]);setStrengthRows([]);}return;}const since=new Date();since.setDate(since.getDate()-29);since.setHours(0,0,0,0);const {data:sessions,error}=await supabase.from("workout_sessions").select("id,title,started_at").eq("user_id",user.id).gte("started_at",since.toISOString()).order("started_at",{ascending:true});if(error)throw error;const weekStart=new Date();weekStart.setHours(0,0,0,0);weekStart.setDate(weekStart.getDate()-6);const {data:foods,error:foodError}=await supabase.from("food_entries").select("logged_at,calories,protein_g").eq("user_id",user.id).gte("logged_at",weekStart.toISOString());if(foodError)throw foodError;const loggedDates=new Set((foods||[]).map(x=>new Date(x.logged_at).toLocaleDateString("en-CA")));const foodCount=(foods||[]).length;const caloriesTotal=(foods||[]).reduce((sum,x)=>sum+Number(x.calories||0),0);const proteinTotal=(foods||[]).reduce((sum,x)=>sum+Number(x.protein_g||0),0);const ids=(sessions||[]).map(x=>x.id);let rows:{exercise_name:string;weight_kg:number|null;reps:number;completed_at:string;session_id:string}[]=[];if(ids.length){const result=await supabase.from("workout_sets").select("exercise_name,weight_kg,reps,completed_at,session_id").eq("user_id",user.id).in("session_id",ids).not("weight_kg","is",null).order("completed_at",{ascending:true});if(result.error)throw result.error;rows=(result.data||[]).filter(x=>x.weight_kg!==null) as typeof rows;}if(active){setWorkouts(sessions||[]);setStrengthRows(rows);setNutritionWeek({calories:loggedDates.size?caloriesTotal/loggedDates.size:0,protein:loggedDates.size?proteinTotal/loggedDates.size:0,loggedDays:loggedDates.size,entries:foodCount});const first=Array.from(new Set(rows.map(x=>x.exercise_name)))[0]||"";setSelectedExercise(current=>current||first);}}catch(error){console.error("Progress activity load failed",error);if(active)setActivityError("Workout trends could not be loaded. Check your connection and refresh.");}finally{if(active)setActivityLoading(false);}})();return()=>{active=false;};},[]);
 const loadLifetimeBests=async()=>{
  if(lifetimeLoading||lifetimeLoaded)return;
  setLifetimeLoading(true);setLifetimeError("");setLifetimeScanned(0);
  try{
   const supabase=createClient();
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError)throw authError;
   if(!user)throw new Error("Sign in to view your lifetime records.");
   const bests=new Map<string,{exercise_name:string;weight_kg:number;reps:number;completed_at:string}>();
   let offset=0;
   while(true){
    const {data,error}=await supabase.from("workout_sets").select("exercise_name,weight_kg,reps,completed_at").eq("user_id",user.id).not("weight_kg","is",null).gt("weight_kg",0).order("weight_kg",{ascending:false}).order("completed_at",{ascending:false}).range(offset,offset+499);
    if(error)throw error;
    const batch=data||[];
    for(const row of batch){
     const load=Number(row.weight_kg),reps=Number(row.reps);
     if(!row.exercise_name||!Number.isFinite(load)||load<=0||!Number.isFinite(reps))continue;
     const current=bests.get(row.exercise_name);
     if(!current||load>current.weight_kg||(load===current.weight_kg&&reps>current.reps))bests.set(row.exercise_name,{exercise_name:row.exercise_name,weight_kg:load,reps,completed_at:row.completed_at});
    }
    offset+=batch.length;setLifetimeScanned(offset);
    if(batch.length<500)break;
   }
   setLifetimeBests(Array.from(bests.values()).sort((a,b)=>b.weight_kg-a.weight_kg||a.exercise_name.localeCompare(b.exercise_name)));
   setLifetimeLoaded(true);
  }catch(error){console.error("Lifetime personal records load failed",error);setLifetimeError("Lifetime records could not be loaded. Check your connection and try again.");}
  finally{setLifetimeLoading(false);}
 };
 const save=async()=>{const value=Number(draft);const waist=waistDraft.trim()===""?undefined:Number(waistDraft);if(!Number.isFinite(value)||value<1||value>500){setMessage("Enter a weight between 1 and 500 kg.");return;}if(waist!==undefined&&(!Number.isFinite(waist)||waist<30||waist>250)){setMessage("Enter a waist measurement between 30 and 250 cm.");return;}setSaving(true);setMessage("");try{const saved=await p.onSave(value.toFixed(1),waist);if(!saved){setMessage("Your check-in could not be saved. Please try again.");return;}if(waist!==undefined)setWaistDraft("");setMessage(waist===undefined?"Weight check-in saved.":"Weight and waist check-ins saved.");}catch(error){console.error("Body check-in failed",error);setMessage("Could not save this check-in. Please try again.");}finally{setSaving(false);}};
 const addProgressPhoto=(file:File)=>{if(!photoOwner){setPhotoMessage("Your account is still loading. Try saving this photo again in a moment.");return;}if(!file.type.startsWith("image/")){setPhotoMessage("Choose an image file.");return;}const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const canvas=document.createElement("canvas");const scale=Math.min(1,720/Math.max(img.width,img.height));canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);const ctx=canvas.getContext("2d");if(!ctx){setPhotoMessage("Could not process this image.");return;}ctx.drawImage(img,0,0,canvas.width,canvas.height);const src=canvas.toDataURL("image/jpeg",0.72);setPhotos(old=>{const next=[{id:crypto.randomUUID(),date:new Date().toISOString(),src},...old].slice(0,6);try{localStorage.setItem("fitledger-progress-photos:"+photoOwner,JSON.stringify(next));setPhotoMessage("Progress photo saved on this device.");return next;}catch{setPhotoMessage("Device storage is full. Delete an older photo and try again.");return old;}});};img.onerror=()=>setPhotoMessage("Could not read this image.");img.src=String(reader.result);};reader.onerror=()=>setPhotoMessage("Could not read this image.");reader.readAsDataURL(file);};
 const waistPoints=p.history.filter(x=>x.waist_cm!==null&&x.waist_cm!==undefined).slice().sort((a,b)=>new Date(a.measured_at).getTime()-new Date(b.measured_at).getTime());
 const weeklyCompare=(key:"weight_kg"|"waist_cm")=>{const source=p.history.filter(x=>x[key]!==null&&x[key]!==undefined);const now=Date.now();const recent=source.filter(x=>now-new Date(x.measured_at).getTime()<=7*86400000);const previous=source.filter(x=>{const age=now-new Date(x.measured_at).getTime();return age>7*86400000&&age<=14*86400000;});const avg=(rows:BodyMetric[])=>rows.length?rows.reduce((sum,x)=>sum+Number(x[key]||0),0)/rows.length:null;return {current:avg(recent),previous:avg(previous),count:recent.length};};
 const weightComparison=weeklyCompare("weight_kg");const waistComparison=weeklyCompare("waist_cm");
 const comparisonLabel=(current:number|null,previous:number|null,unit:string)=>current===null?"No check-ins this week":previous===null?"No previous-week data":`${current-previous>0?"↑":current-previous<0?"↓":"→"} ${Math.abs(current-previous).toFixed(1)} ${unit} vs previous 7 days`;
 const weightPoints=p.history.filter(x=>x.weight_kg!==null).slice().sort((a,b)=>new Date(a.measured_at).getTime()-new Date(b.measured_at).getTime()).map(x=>({date:new Date(x.measured_at).toLocaleDateString("en-PH",{month:"short",day:"numeric"}),weight:Number(x.weight_kg)}));
 const dayMap=new Map<string,{date:string;workouts:number}>();for(let offset=29;offset>=0;offset--){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-offset);const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");dayMap.set(key,{date:d.toLocaleDateString("en-PH",{month:"short",day:"numeric"}),workouts:0});}
 for(const session of workouts){const d=new Date(session.started_at);const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");const point=dayMap.get(key);if(point)point.workouts+=1;}
 const workoutPoints=Array.from(dayMap.values());
 const sevenDaysAgo=new Date();sevenDaysAgo.setHours(0,0,0,0);sevenDaysAgo.setDate(sevenDaysAgo.getDate()-6);const weekSessions=workouts.filter(x=>new Date(x.started_at)>=sevenDaysAgo).length;const weekSets=strengthRows.filter(x=>new Date(x.completed_at)>=sevenDaysAgo);const weeklyVolume=weekSets.reduce((sum,x)=>sum+Number(x.weight_kg||0)*Number(x.reps||0),0);const consistency=Math.min(100,Math.round(weekSessions/3*100)); const exercises=Array.from(new Set(strengthRows.map(x=>x.exercise_name))).sort();
 const strengthPoints=strengthRows.filter(x=>x.exercise_name===selectedExercise).reduce((acc,row)=>{const date=new Date(row.completed_at).toLocaleDateString("en-PH",{month:"short",day:"numeric"});const existing=acc.find(x=>x.date===date);if(existing){existing.load=Math.max(existing.load,Number(row.weight_kg));existing.reps=Math.max(existing.reps,Number(row.reps));}else acc.push({date,load:Number(row.weight_kg),reps:Number(row.reps)});return acc;},[] as {date:string;load:number;reps:number}[]);
 const recentBestMap=new Map<string,{exercise_name:string;weight_kg:number;reps:number;completed_at:string}>();
 for(const row of strengthRows){if(row.weight_kg===null||row.weight_kg<=0)continue;const current=recentBestMap.get(row.exercise_name);if(!current||row.weight_kg>current.weight_kg||(row.weight_kg===current.weight_kg&&row.reps>current.reps))recentBestMap.set(row.exercise_name,{exercise_name:row.exercise_name,weight_kg:row.weight_kg,reps:row.reps,completed_at:row.completed_at});}
 const recentBests=Array.from(recentBestMap.values()).sort((a,b)=>b.weight_kg-a.weight_kg).slice(0,6);
 return <><Heading eyebrow="PROGRESS / BODY & HABITS" title={<>Progress, not <em>pressure.</em></>} description="Look for the trend, not a perfect day."/><RankCard xp={p.xp}/><div className="section-heading"><div><div className="eyebrow">YOUR LAST 7 DAYS</div><h3>Weekly fitness snapshot</h3></div><span className="subtle-label">SAVED DATA ONLY</span></div><div className="fitness-snapshot"><div className="panel-card snapshot-card"><div className="eyebrow">AVG CALORIES</div><strong>{nutritionWeek.loggedDays?Math.round(nutritionWeek.calories).toLocaleString():"—"}</strong><small>kcal per logged day</small></div><div className="panel-card snapshot-card"><div className="eyebrow">AVG PROTEIN</div><strong>{nutritionWeek.loggedDays?Math.round(nutritionWeek.protein):"—"}</strong><small>grams per logged day</small></div><div className="panel-card snapshot-card"><div className="eyebrow">WORKOUT CONSISTENCY</div><strong>{weekSessions}/3</strong><small>sessions · {consistency}% of 3-session reference</small><div className="wide-track"><span style={{width:consistency+"%"}}/></div></div><div className="panel-card snapshot-card"><div className="eyebrow">LOADED VOLUME</div><strong>{weeklyVolume>=1000?(weeklyVolume/1000).toFixed(1)+"k":Math.round(weeklyVolume).toLocaleString()}</strong><small>kg × reps · loaded sets only</small></div></div><p className="nutrition-guide-note">Nutrition averages use days with at least one saved food entry. The three-session reference is a simple tracking benchmark, not a medical or coaching assessment. Loaded volume excludes bodyweight and unweighted sets.</p><div className="section-heading"><div><div className="eyebrow">RECENT PERSONAL BESTS</div><h3>Best recorded loads · 30 days</h3></div><span className="subtle-label">SAVED SETS</span></div>{activityLoading?<div className="panel-card empty-state">Loading recent bests…</div>:recentBests.length===0?<div className="panel-card empty-state"><b>No loaded sets yet</b><span>Record a weight in kilograms to build your recent bests. These are actual logged loads, not estimated one-rep maxes or lifetime records.</span></div>:<div className="recent-best-grid">{recentBests.map(item=><div className="panel-card recent-best-card" key={item.exercise_name}><div className="eyebrow">{item.exercise_name}</div><strong>{item.weight_kg.toFixed(1)} <small>kg</small></strong><span>{item.reps} reps · {new Date(item.completed_at).toLocaleDateString("en-PH",{month:"short",day:"numeric"})}</span></div>)}</div>}<div className="section-heading lifetime-record-heading"><div><div className="eyebrow">ALL-TIME PERSONAL RECORDS</div><h3>Lifetime best recorded loads</h3></div><button type="button" className="history-load-btn" onClick={()=>void loadLifetimeBests()} disabled={lifetimeLoading||lifetimeLoaded}>{lifetimeLoading?`Scanning ${lifetimeScanned.toLocaleString()} sets…`:lifetimeLoaded?"Records loaded":"Load lifetime records"} <ArrowRight size={14}/></button></div>{lifetimeError?<div className="panel-card empty-state" role="alert">{lifetimeError}</div>:lifetimeLoading?<div className="panel-card empty-state" role="status">Reviewing your saved weighted sets · {lifetimeScanned.toLocaleString()} scanned so far</div>:lifetimeLoaded&&lifetimeBests.length===0?<div className="panel-card empty-state"><b>No weighted sets found</b><span>Save a set with a load greater than zero to build your lifetime records.</span></div>:lifetimeLoaded?<><div className="recent-best-grid">{lifetimeBests.map(item=><div className="panel-card recent-best-card" key={item.exercise_name}><div className="eyebrow">{item.exercise_name}</div><strong>{item.weight_kg.toFixed(1)} <small>kg</small></strong><span>{item.reps} reps · {item.completed_at?new Date(item.completed_at).toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"}):"Date unavailable"}</span></div>)}</div><p className="nutrition-guide-note">Lifetime bests use every saved weighted set in your account. They show the heaviest recorded load per exercise, not an estimated one-rep max.</p></>:<p className="nutrition-guide-note">Load this on demand to scan your complete saved workout history. Only sets with a recorded load above zero are included.</p>}<div className="progress-summary"><div className="panel-card"><div className="eyebrow">LATEST BODY WEIGHT</div><div className="weight-number">{p.weight}<small> kg</small></div><span className="muted">Your latest saved check-in</span><label className="weight-input-label">New check-in (kg)<input type="number" min="1" max="500" step="0.1" inputMode="decimal" aria-label="Weight in kilograms" value={draft} onChange={e=>setDraft(e.target.value)}/></label><button className="food-save-btn progress-save-btn" type="button" onClick={()=>void save()} disabled={saving}>{saving?"Saving…":"Save check-in"} <Check size={15}/></button>{message&&<p className="food-form-message" role="status">{message}</p>}</div><div className="panel-card"><div className="eyebrow">YOUR APPROACH</div><h3>Body recomposition</h3><p className="muted">Build strength while gradually improving body composition. Keep training consistent, eat enough, and track changes over time.</p><div className="goal-tag"><Target size={15}/> Strength + sustainable habits</div></div><div className="panel-card"><div className="eyebrow">WAIST MEASUREMENT</div><div className="weight-number">{waistPoints.length?Number(waistPoints[waistPoints.length-1].waist_cm).toFixed(1):"—"}<small> cm</small></div><span className="muted">Latest recorded waist check-in</span><label className="weight-input-label">New waist check-in (cm)<input type="number" min="30" max="250" step="0.1" inputMode="decimal" value={waistDraft} onChange={e=>setWaistDraft(e.target.value)} placeholder="Optional"/></label></div></div>
 <div className="section-heading"><div><div className="eyebrow">BODY WEIGHT · ACTUAL CHECK-INS</div><h3>Weight trend</h3></div><span className="subtle-label">{weightPoints.length} MEASUREMENTS</span></div>{weightPoints.length<2?<div className="panel-card empty-state"><b>{weightPoints.length===0?"No weight trend yet":"One more check-in to show a trend"}</b><span>Only your saved measurements appear here. Add another check-in on a different day to see the line.</span></div>:<div className="panel-card progress-chart"><div className="chart-caption">Recorded weight · kilograms</div><div style={{width:"100%",height:230}}><ResponsiveContainer width="100%" height="100%"><LineChart data={weightPoints} margin={{top:12,right:12,left:-18,bottom:4}}><CartesianGrid stroke="#343d2e" strokeDasharray="3 3"/><XAxis dataKey="date" tick={{fill:"#aab29f",fontSize:10}} axisLine={false} tickLine={false}/><YAxis domain={["auto","auto"]} tick={{fill:"#aab29f",fontSize:10}} axisLine={false} tickLine={false} width={42}/><Tooltip contentStyle={{background:"#20251e",border:"1px solid #46513b",borderRadius:8,color:"#f1f4eb"}} formatter={(value)=>[Number(value).toFixed(1)+" kg","Weight"]}/><Line type="monotone" dataKey="weight" stroke="#b9ee5c" strokeWidth={2.5} dot={{r:3,fill:"#b9ee5c",stroke:"#1b2118",strokeWidth:2}} activeDot={{r:5}}/></LineChart></ResponsiveContainer></div></div>}
 <div className="section-heading"><div><div className="eyebrow">WEEKLY BODY CHECK</div><h3>Recent comparison</h3></div><span className="subtle-label">ACTUAL RECORDS</span></div><div className="progress-summary"><div className="panel-card"><b>Weight · last 7 days</b><div className="weight-number">{weightComparison.current===null?"—":weightComparison.current.toFixed(1)}<small> kg avg</small></div><span className="muted">{weightComparison.count} check-ins · {comparisonLabel(weightComparison.current,weightComparison.previous,"kg")}</span></div><div className="panel-card"><b>Waist · last 7 days</b><div className="weight-number">{waistComparison.current===null?"—":waistComparison.current.toFixed(1)}<small> cm avg</small></div><span className="muted">{waistComparison.count} check-ins · {comparisonLabel(waistComparison.current,waistComparison.previous,"cm")}</span></div></div>
 <div className="section-heading"><div><div className="eyebrow">PROGRESS PHOTOS</div><h3>Visual check-ins</h3></div><span className="subtle-label">PRIVATE · THIS DEVICE</span></div><div className="panel-card progress-photos"><label className="food-save-btn photo-upload">Add progress photo <input type="file" accept="image/*" capture="environment" onChange={e=>{const file=e.target.files?.[0];if(file)addProgressPhoto(file);e.currentTarget.value="";}}/></label><p className="nutrition-guide-note">Photos are resized and saved only in this browser on this device. They are not uploaded to Supabase. Keep photos private and use consistent lighting and conditions.</p>{photoMessage&&<p className="food-form-message" role="status">{photoMessage}</p>}{photos.length===0?<div className="empty-state compact-empty">No progress photos saved yet.</div>:<div className="progress-photo-grid">{photos.map(photo=><div className="progress-photo-item" key={photo.id}><img src={photo.src} alt={"Progress photo from "+new Date(photo.date).toLocaleDateString("en-PH")}/><div><small>{new Date(photo.date).toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"})}</small><button type="button" className="icon-btn" aria-label="Delete progress photo" onClick={()=>{if(!window.confirm("Delete this progress photo from this device?"))return;setPhotos(old=>{const next=old.filter(x=>x.id!==photo.id);localStorage.setItem("fitledger-progress-photos:"+photoOwner,JSON.stringify(next));return next;});}}><X size={14}/></button></div></div>)}</div>}</div>
 <div className="section-heading"><div><div className="eyebrow">TRAINING · LAST 30 DAYS</div><h3>Workout consistency</h3></div><span className="subtle-label">{workouts.length} SESSIONS</span></div>{activityLoading?<div className="panel-card empty-state">Loading workout activity…</div>:activityError?<div className="panel-card empty-state">{activityError}</div>:workouts.length===0?<div className="panel-card empty-state"><b>No saved workouts in this period</b><span>When you save workout sessions, your daily training frequency will appear here.</span></div>:<div className="panel-card progress-chart"><div className="chart-caption">Saved workout sessions per day · not individual exercises</div><div style={{width:"100%",height:220}}><ResponsiveContainer width="100%" height="100%"><BarChart data={workoutPoints} margin={{top:12,right:8,left:-18,bottom:4}}><CartesianGrid stroke="#343d2e" strokeDasharray="3 3"/><XAxis dataKey="date" interval={4} tick={{fill:"#aab29f",fontSize:10}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fill:"#aab29f",fontSize:10}} axisLine={false} tickLine={false} width={32}/><Tooltip contentStyle={{background:"#20251e",border:"1px solid #46513b",borderRadius:8,color:"#f1f4eb"}} formatter={(value)=>[value+" session(s)","Workouts"]}/><Bar dataKey="workouts" fill="#b9ee5c" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div></div>}
 <div className="section-heading"><div><div className="eyebrow">RECORDED LOADS · LAST 30 DAYS</div><h3>Strength progression</h3></div><span className="subtle-label">{strengthRows.length} LOADED SETS</span></div>{activityLoading?<div className="panel-card empty-state">Loading recorded strength…</div>:exercises.length===0?<div className="panel-card empty-state"><b>No loaded sets recorded yet</b><span>Enter a load in kilograms when saving a workout. Bodyweight or blank-load sets are not estimated or plotted.</span></div>:<div className="panel-card progress-chart"><label className="strength-select-label">Exercise<select value={selectedExercise} onChange={e=>setSelectedExercise(e.target.value)}>{exercises.map(name=><option key={name} value={name}>{name}</option>)}</select></label>{strengthPoints.length<2?<div className="empty-state compact-empty"><b>More sessions needed</b><span>Save the same exercise with a recorded load on another date to compare strength over time.</span>{strengthPoints.length===1&&<strong>{strengthPoints[0].load.toFixed(1)} kg · {strengthPoints[0].date}</strong>}</div>:<><div className="chart-caption">Highest recorded set load per day · kilograms</div><div style={{width:"100%",height:220}}><ResponsiveContainer width="100%" height="100%"><LineChart data={strengthPoints} margin={{top:12,right:12,left:-18,bottom:4}}><CartesianGrid stroke="#343d2e" strokeDasharray="3 3"/><XAxis dataKey="date" tick={{fill:"#aab29f",fontSize:10}} axisLine={false} tickLine={false}/><YAxis domain={["auto","auto"]} tick={{fill:"#aab29f",fontSize:10}} axisLine={false} tickLine={false} width={42}/><Tooltip contentStyle={{background:"#20251e",border:"1px solid #46513b",borderRadius:8,color:"#f1f4eb"}} formatter={(value)=>[Number(value).toFixed(1)+" kg","Load"]}/><Line type="monotone" dataKey="load" stroke="#7fc9ff" strokeWidth={2.5} dot={{r:3,fill:"#7fc9ff",stroke:"#1b2118",strokeWidth:2}}/></LineChart></ResponsiveContainer></div></>}</div>}
 <div className="section-heading"><div><div className="eyebrow">WEIGHT HISTORY</div><h3>Your saved check-ins</h3></div><span className="subtle-label">{p.history.length} RECORDS</span></div>{p.history.length===0?<div className="panel-card empty-state"><b>No check-ins yet</b><span>Save your first measurement above. Trends will appear as you add records.</span></div>:<div className="panel-card metric-history">{p.history.slice(0,12).map(item=><div className="activity-row" key={item.id}><span className="activity-mark"><TrendingUp size={14}/></span><span><b>{new Date(item.measured_at).toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"})}</b><small>{new Date(item.measured_at).toLocaleTimeString("en-PH",{hour:"numeric",minute:"2-digit"})}</small></span><strong>{item.weight_kg===null?"—":item.weight_kg.toFixed(1)+" kg"}</strong></div>)}</div>}<div className="panel-card progress-reminder"><Activity size={19}/><div><b>One data point at a time</b><p>Weight can fluctuate from day to day. Consider waist, strength, sleep and how you feel too. A single weigh-in never tells the whole story. Charts show only measurements and workout loads you actually saved; no estimated values are added.</p></div></div></>;
}
