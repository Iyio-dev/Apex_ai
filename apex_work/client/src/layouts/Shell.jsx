import { useStudyReminders } from '../hooks/useStudyReminders';
import { ReminderDot } from '../components/ui/ReminderDot';
import {useWorkspaceVisits} from '../features/Usage';
import { BrandMark } from "../components/ui/BrandMark";
import React, { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Activity as ActivityIcon, LayoutDashboard, BookOpen, CalendarDays, ClipboardCheck, ChartNoAxesCombined, UserRound, BrainCircuit, LogOut, Menu, Sun, Moon, Monitor, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { AdminNav } from '../features/admin/AdminNav';
import { Dashboard } from '../features/dashboard/Dashboard';
import { Profile } from '../features/profile/Profile';
import { TopicTest } from '../features/syllabus/TopicTest';
import { Syllabus } from '../features/syllabus/Syllabus';
import { Plans } from '../features/plans/Plans';
import { Assessment } from '../features/assessment/Assessment';
import { Progress } from '../features/progress/Progress';
import { Analysis } from '../features/analysis/Analysis';
import { Activity } from '../features/activity/Activity';
import Admin from '../features/admin/Admin';
const LearningData = React.lazy(() => import('../features/admin/LearningData'));
const groups=[['WORKSPACE', [['/','Overview',LayoutDashboard],['/activity','Activity',ActivityIcon],['/plans','Study plans',CalendarDays],['/assessment','Daily assessment',ClipboardCheck]]],['LEARNING',[['/syllabus','Syllabus',BookOpen],['/progress','Progress',ChartNoAxesCombined],['/analysis','AI Overview',BrainCircuit],['/profile','Academic profile',UserRound]]]];
const mobileLinks=[groups[0][1][0],groups[0][1][2],groups[0][1][3],groups[0][1][1]];
export function Shell(){
 const {theme,setTheme}=useTheme(),{user,logout}=useAuth();
 useWorkspaceVisits(user);
 const reminders = useStudyReminders(user.id);
 const badges = {
   '/profile': reminders?.needsProfile && 'Set up your academic profile',
   '/assessment': reminders?.dailyUnopened && 'Open today’s daily assessment'
 };
 const [open,setOpen]=useState(false);const location=useLocation();
 useEffect(()=>setOpen(false),[location.pathname]);
 useEffect(()=>{if(!open)return;const close=e=>{if(e.key==='Escape')setOpen(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[open]);
 const current=groups.flatMap(x=>x[1]).find(x=>x[0]===location.pathname)?.[1] || (location.pathname==='/admin/data'?'Learning data':location.pathname==='/admin'?'Content admin':'Workspace');
 return <div className={`apex-app workspace-shell ${['/', '/assessment'].includes(location.pathname) ? 'study-shell' : ''}`}>
  {open&&<button className="workspace-overlay" aria-label="Close navigation" onClick={()=>setOpen(false)}/>}
  <aside id="workspace-navigation" className={`apex-sidebar workspace-sidebar ${open?'workspace-sidebar-open':''}`}>
   <div className="workspace-brand"><BrandMark size={42}/><div><strong>APEX<span>.</span></strong><small>STUDENT WORKSPACE</small></div><button className="workspace-mobile-close" aria-label="Close navigation" onClick={()=>setOpen(false)}><X size={22}/></button></div>
   <nav className="workspace-nav" aria-label="Main navigation">{groups.map(([label,items])=><div key={label}><p className="workspace-nav-label">{label}</p>{items.map(([to,name,Icon])=><NavLink key={to} to={to} end={to==='/'} onClick={()=>setOpen(false)} className={({isActive})=>`workspace-nav-link ${isActive?'active':''}`}><Icon size={19}/><span>{name}</span><ReminderDot label={badges[to]}/></NavLink>)}</div>)}<AdminNav/></nav>
   <div className="workspace-account"><div className="theme-switch" role="group" aria-label="Appearance">{[['light',Sun],['dark',Moon],['system',Monitor]].map(([value,Icon])=><button key={value} title={value} aria-label={`${value} theme`} aria-pressed={theme===value} onClick={()=>setTheme(value)} className={theme===value?'selected':''}><Icon size={17}/></button>)}</div><div className="flex items-center gap-3 mt-4"><span className="workspace-avatar">{user.name?.[0]?.toUpperCase()||'A'}</span><div className="min-w-0"><p className="font-semibold truncate text-sm">{user.name}</p><p className="muted truncate">{user.email}</p></div></div><button className="workspace-nav-link mt-2 w-full" onClick={logout}><LogOut size={18}/> Sign out</button></div>
  </aside>
  <main className="workspace-main"><header className="apex-header workspace-topbar"><div className="flex items-center gap-3 min-w-0"><button className="workspace-menu" aria-expanded={open} aria-controls="workspace-navigation" aria-label="Open navigation" onClick={()=>setOpen(!open)}><Menu size={23}/></button><BrandMark size={32}/><div className="min-w-0"><p className="workspace-kicker">APEX</p><h1 className="font-bold text-lg truncate">{location.pathname==='/' ? 'APEX AI' : current}</h1></div></div><NavLink to="/profile" className="workspace-avatar relative" aria-label={badges['/profile'] || "Academic profile"}>{user.name?.[0]?.toUpperCase()||'A'}<span className="absolute -right-0.5 -top-1"><ReminderDot label={badges['/profile']}/></span></NavLink></header>
  <div className="workspace-content"><Routes><Route index element={<Dashboard key={reminders?.dashboardKey ?? 0} reminders={reminders}/>}/><Route path="activity" element={<Activity/>}/><Route path="profile" element={<Profile/>}/><Route path="syllabus" element={<Syllabus/>}/><Route path="syllabus/test/:topic" element={<TopicTest/>}/><Route path="plans" element={<Plans/>}/><Route path="assessment" element={<Assessment/>}/><Route path="progress" element={<Progress/>}/><Route path="analysis" element={<Analysis/>}/><Route path="admin" element={<Admin/>}/><Route path="admin/data" element={<React.Suspense fallback={<p role="status">Loading learning data…</p>}><LearningData/></React.Suspense>}/><Route path="*" element={<Navigate to="/"/>}/></Routes></div></main>
  <nav className="workspace-bottom" aria-label="Quick navigation">{mobileLinks.map(([to,name,Icon])=><NavLink key={to} to={to} end={to==='/'}><span className="relative"><Icon size={20}/><span className="absolute -right-2 -top-1"><ReminderDot label={badges[to]}/></span></span><span>{to==='/assessment'?'Daily':to==='/plans'?'Plans':name}</span></NavLink>)}<button onClick={()=>setOpen(!open)} aria-expanded={open} aria-controls="workspace-navigation"><Menu size={20}/><span>More</span></button></nav>
 </div>;
}
