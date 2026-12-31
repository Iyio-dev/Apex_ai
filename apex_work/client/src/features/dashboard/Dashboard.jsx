import { ReminderDot } from '../../components/ui/ReminderDot';
import { ProfileMessage } from '../../components/ui/ProfileMessage';
import { QuestionText } from '../../components/ui/QuestionText';
import {useEvidence,EvidenceNotice,EvidenceList} from "../evidence/LearningEvidence";
import { AndroidDownload } from '../../components/ui/AndroidDownload';
import React, {useEffect,useState} from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ArrowRight, Target, ChevronLeft, ChevronRight, Pause, Play, CalendarDays, BrainCircuit, ClipboardCheck, RefreshCw, UserRound } from 'lucide-react';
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

  let next = { to: '/plans', label: 'Open study plans' };
  if (!hasProfile) next = { to: '/profile', label: 'Set up your academic profile' };
  else if (remaining.length) next = { to: '/plans', label: 'Go to study plans' };
  else if (data && !daily?.submitted && !daily?.blockedUntilTomorrow) next = dailyAction;
  else if (data && !data.currentPlan) next = { to: '/plans', label: 'Create a study plan' };

  return (
    <div className="dashboard-flow student-dashboard">
      <section className="welcome-hero">
        <div>
          <p className="welcome-date"><CalendarDays size={16} aria-hidden="true" /> {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h2>Welcome, {user?.name?.trim().split(/\s+/)[0] || 'learner'}.</h2>
          <p>{error ? 'You can still open your study tools.' : !hasProfile ? 'Choose your programme and subjects to get started.' : remaining.length ? <QuestionText>{remaining[0].title}</QuestionText> : 'No unfinished sessions on today’s schedule.'}</p>
          <Link className="welcome-action" to={next.to}>{!hasProfile && <ReminderDot label="Setup required" />} {next.label} <ArrowRight size={18} /></Link>
        </div>
      </section>

      {error && <div className="workspace-error" role="alert">
        <p><ProfileMessage message={error} /></p>
        <button className="workspace-link" onClick={refresh}><RefreshCw size={15} /> Retry dashboard</button>
      </div>}

      {data && hasProfile && <>
        <div className="dashboard-columns today-panels">
          <section className="panel study-panel">
            <div className="study-panel-heading">
              <span className="activity-symbol"><CalendarDays size={21} aria-hidden="true" /></span>
              <div>
                <h3>Today’s study sessions</h3>
                {schedule.length > 0 && <p className="muted">{remaining.length} remaining · {schedule.length} on the schedule</p>}
              </div>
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
            <Link to="/plans" className="workspace-link mt-3">View study plans <ArrowRight size={16} /></Link>
          </section>

          <section className="panel study-panel">
            <div className="study-panel-heading">
              <span className="activity-symbol activity-assessment"><ClipboardCheck size={21} aria-hidden="true" /></span>
              <h3>Daily assessment {reminders?.dailyUnopened && <ReminderDot label="Unopened today" />}</h3>
            </div>
            <div className="daily-state">
              <strong>{daily?.blockedUntilTomorrow ? 'Available tomorrow' : daily?.submitted ? (daily.total ? `${daily.score}/${daily.total} correct` : 'Completed') : daily ? 'Questions ready' : 'Not started'}</strong>
              <p>{daily?.blockedUntilTomorrow ? 'Your next assessment will use your updated programme and subjects.' : daily?.submitted ? 'Review your answers and explanations.' : 'Practise topics from your selected subjects.'}</p>
            </div>
            <Link to={dailyAction.to} className="workspace-link mt-3">{dailyAction.label} <ArrowRight size={16} /></Link>
          </section>
        </div>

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
