import { ReminderDot } from '../../components/ui/ReminderDot';
import { ProfileMessage } from '../../components/ui/ProfileMessage';
import { QuestionText } from '../../components/ui/QuestionText';
import {useEvidence,EvidenceNotice,EvidenceList} from "../evidence/LearningEvidence";
import { AndroidDownload } from '../../components/ui/AndroidDownload';
import React, {useEffect,useState} from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ArrowRight, Target, ChevronLeft, ChevronRight, Pause, Play, CalendarDays, BrainCircuit, RefreshCw, UserRound } from 'lucide-react';
import { useLoad } from '../../hooks/useLoad';
import { useAuth } from '../../context/AuthContext';
import { ProgressCards } from '../progress/ProgressCards';
import { ApexLoader } from '../../components/ui/ApexLoader';
import { ActivityFeed } from '../activity/Activity';
const adviceGroups=[['start','Start','Build a new habit'],['stop','Stop','Remove a barrier'],['reduce','Reduce','Spend less time on this'],['reinforce','Reinforce','Keep what works']];
function OverviewCarousel({overview}){
 const cards=adviceGroups.flatMap(([key,title,subtitle])=>(overview?.[key]||[]).map((item,i)=>({key:`${key}-${i}`,title,subtitle,...item})));
 const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[interacting,setInteracting]=useState(false);
 const length=cards.length; const current=cards[index%Math.max(length,1)];
 useEffect(()=>{if(paused||interacting||length<2||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=setInterval(()=>setIndex(i=>(i+1)%length),6500);return()=>clearInterval(timer);},[length,paused,interacting]);
 const move=step=>{setPaused(true);setIndex(i=>(i+step+length)%length)};
 return <section className="overview-highlight" aria-label="Personalized AI overview highlights" onMouseEnter={()=>setInteracting(true)} onMouseLeave={()=>setInteracting(false)} onFocus={()=>setInteracting(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setInteracting(false)}}><div className="overview-head"><div><span className="overview-eyebrow"><BrainCircuit size={17}/> YOUR AI OVERVIEW</span><h3>{current?`${current.title} · ${current.subtitle}`:'Study advice'}</h3></div><Link to="/analysis" className="overview-link">Full overview <ArrowRight size={15}/></Link></div>{current?<><div className="overview-slide" aria-live={paused?'polite':'off'}><p className="overview-advice"><QuestionText>{current.action}</QuestionText></p><p className="overview-step"><QuestionText>{current.firstStep}</QuestionText></p></div>{length>1&&<div className="overview-controls"><button aria-label="Previous insight" onClick={()=>move(-1)}><ChevronLeft size={19}/></button><div className="overview-dots" aria-label={`Insight ${index%length+1} of ${length}`}>{cards.map((card,i)=><button key={card.key} className={i===index%length?'active':''} aria-label={`Show ${card.title} insight ${i+1}`} aria-pressed={i===index%length} onClick={()=>{setPaused(true);setIndex(i)}}/>)}</div><button aria-label="Next insight" onClick={()=>move(1)}><ChevronRight size={19}/></button><button aria-label={paused?'Play carousel':'Pause carousel'} onClick={()=>setPaused(p=>!p)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button></div>}</>:<div className="overview-slide"><p className="overview-advice">What’s getting in the way of studying?</p><p className="overview-step">Answer five questions to get advice based on your study habits and results.</p><Link to="/analysis" className="welcome-action">Start my check-in <ArrowRight size={16}/></Link></div>}</section>;
}

const unfinished = activity => !activity.continued && (!activity.status || activity.status === 'scheduled' || activity.status === 'partial');

export function Dashboard({ reminders }) {
  const evidence = useEvidence();
  const { user } = useAuth();
  const { data, error, loading, refresh } = useLoad('/academic/dashboard');

  if (loading) return <ApexLoader message="Loading your dashboard" />;

  const daily = data?.assessment;
  const schedule = data?.todaysActivities ?? [];
  const remaining = schedule.filter(unfinished);
  const visibleSessions = [...remaining, ...schedule.filter(activity => !unfinished(activity))].slice(0, 5);
  const hasProfile = reminders ? !reminders.needsProfile : data?.progress?.programme !== null;
  const dailyAction = daily?.blockedUntilTomorrow
    ? { to: '/assessment?tab=daily', label: 'View daily history' }
    : { to: '/assessment', label: daily?.submitted ? 'Review today’s answers' : daily ? 'Open daily assessment' : 'Start daily assessment' };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  const programme = { oau_jupeb: 'OAU JUPEB', general_jupeb: 'JUPEB', jamb_waec: 'JAMB / WAEC' }[data?.progress?.programme];

  return (
    <div className="dashboard-flow student-dashboard">
      <header className="study-intro">
        <h2>Good {greeting}, {user?.name?.trim().split(/\s+/)[0] || 'learner'}</h2>
        <p className="muted">{hasProfile && programme}</p>
      </header>
      {!hasProfile && <section className="study-focus">
        <h3>Choose your programme and subjects</h3>
        <Link className="study-action" to="/profile">
          <ReminderDot label="Setup required" /> Set up your academic profile <ArrowRight size={18} />
        </Link>
      </section>}

      {error && <div className="workspace-error" role="alert">
        <p><ProfileMessage message={error} /></p>
        <button className="workspace-link" onClick={refresh}><RefreshCw size={15} /> Retry dashboard</button>
      </div>}

      {data && hasProfile && <>
        <div className="dashboard-columns today-panels">
          <section className="study-focus">
            <p className="study-label">Daily assessment <ReminderDot label={reminders?.dailyUnopened && 'Unopened today'} /></p>
            <h3>{daily?.blockedUntilTomorrow ? 'Available tomorrow' : daily?.submitted
              ? (daily.total ? `${daily.score}/${daily.total} correct` : 'Completed')
              : daily?.total ? `${daily.total} question${daily.total === 1 ? '' : 's'} ready` : 'Today’s practice'}</h3>
            <p>{daily?.blockedUntilTomorrow ? 'Your next assessment will use your updated programme and subjects.' : daily?.submitted ? 'Review your answers and explanations.' : 'Practise topics from your selected subjects.'}</p>
            <Link to={dailyAction.to} className="study-action">{dailyAction.label} <ArrowRight size={17}/></Link>
          </section>
          <section className="today-plan">
            <div className="dashboard-section-title">
              <h3>Study plan</h3>
              <Link to="/plans" className="workspace-link">{data.currentPlan ? 'View all' : 'Create plan'} <ArrowRight size={16}/></Link>
            </div>
            {visibleSessions.length ? <ul className="schedule-list">
              {visibleSessions.map(activity => (
                <li className="schedule-row" key={`${activity.planId}-${activity._id}`}>
                  <span className={`schedule-dot ${activity.status === 'completed' ? 'done' : ''}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words"><QuestionText>{activity.title}</QuestionText></p>
                    <p className="muted">{activity.subject} · {activity.estimatedMinutes} min planned</p>
                  </div>
                  <span className="schedule-status">{activity.continued ? 'rescheduled' : activity.status || 'scheduled'}</span>
                </li>
              ))}
            </ul> : <p className="muted my-4">No sessions scheduled for today.</p>}
          </section>
        </div>
        <nav className="study-shortcuts" aria-label="Practice tools">
          <Link to="/syllabus">Choose a topic to practise <ChevronRight size={18}/></Link>
          <Link to="/assessment?tab=daily">Daily assessment history <ChevronRight size={18}/></Link>
        </nav>

        <section className="study-snapshot">
          <div className="dashboard-section-title">
            <h3>Your progress</h3>
            <Link to="/progress" className="workspace-link">View all progress <ArrowRight size={15} /></Link>
          </div>
          <ProgressCards stats={data.progress} evidence={evidence} compact />
          <EvidenceNotice e={evidence} />
        </section>
        <EvidenceList e={evidence} compact />
        <OverviewCarousel overview={data.overview} />
      </>}

      <div className="dashboard-columns">
        <ActivityFeed compact />
        <section className="panel study-panel">
          <h3>Study tools</h3>
          <div className="quick-links">
            {[
              ['/syllabus', 'Syllabus', 'Browse topics in your selected subjects', BookOpen],
              ['/assessment?tab=practice', 'Topic test scores', 'Review your saved topic practice results', Target],
              ['/profile', 'Academic profile', 'Manage your programme and subjects', UserRound],
            ].map(([to, title, detail, Icon]) => (
              <Link key={to} to={to}>
                <span className="activity-symbol"><Icon size={20} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1"><strong>{title}</strong><small>{detail}</small></span>
                <ArrowRight size={17} />
              </Link>
            ))}
          </div>
          <AndroidDownload className="welcome-action android-download" />
          <p className="muted mt-2">Android beta · Debug-signed · Internet required. If Android reports a signature conflict, you may need to reinstall.</p>
        </section>
      </div>
    </div>
  );
}
