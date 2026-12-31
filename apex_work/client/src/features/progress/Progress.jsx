import { ProfileMessage } from "../../components/ui/ProfileMessage";
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, ClipboardCheck } from 'lucide-react';
import { useEvidence, EvidenceList, EvidenceNotice } from '../evidence/LearningEvidence';
import { ApexLoader } from '../../components/ui/ApexLoader';
import { Header } from '../../components/ui/Header';
import { useLoad } from '../../hooks/useLoad';
import { prettyDate } from '../../lib/format';
import { ProgressCards } from './ProgressCards';

function ProgressBar({ label, count, total }) {
  const value = total ? Math.round(count / total * 100) : 0;
  return (
    <div className="progress-item">
      <div className="progress-bar-label">
        <span>{label}</span>
        <strong>{count}/{total}</strong>
      </div>
      {total > 0 && <div className="workspace-progress" role="progressbar" aria-label={label}
        aria-valuenow={value} aria-valuetext={`${count} of ${total}`}>
        <span style={{ width: `${value}%` }} />
      </div>}
    </div>
  );
}

export function Progress() {
  const evidence = useEvidence();
  const { data, error, loading, refresh } = useLoad('/academic/statistics');
  const planned = data?.activities.planned ?? data?.activities.total;
  const scores = data?.recentScores?.filter(score => score.total > 0) ?? [];

  return (
    <>
      <Header title="Your learning progress" subtitle="Review completed sessions, logged study time and assessment results." />
      {error && <div className="workspace-error" role="alert">
        <ProfileMessage message={error} /> <button onClick={refresh} className="underline font-semibold">Try again</button>
      </div>}
      {loading ? <ApexLoader message="Loading your progress" /> : data && (
        <div className="dashboard-flow">
          <ProgressCards stats={data} evidence={evidence} />
          <EvidenceNotice e={evidence} />
          <div className="dashboard-columns progress-details">
            <section className="panel study-panel">
              <div className="study-panel-heading">
                <span className="activity-symbol"><CalendarDays size={21} aria-hidden="true" /></span>
                <h3>Study plan progress</h3>
              </div>
              {planned ? (
                <ProgressBar label="Sessions completed" count={data.activities.completed} total={planned} />
              ) : <p className="muted my-4">Your session progress will appear after you create a study plan.</p>}
              <Link className="workspace-link" to="/plans">View study plans <ArrowRight size={15} /></Link>
            </section>
            <section className="panel study-panel">
              <div className="study-panel-heading">
                <span className="activity-symbol activity-assessment"><ClipboardCheck size={21} aria-hidden="true" /></span>
                <h3>Recent daily assessments</h3>
              </div>
              {scores.length ? scores.map(score => (
                <ProgressBar key={score.day} label={prettyDate(score.submittedAt || score.day)}
                  count={score.score} total={score.total} />
              )) : <p className="muted my-4">Finish a daily assessment to see your score here.</p>}
              <Link className="workspace-link" to="/assessment?tab=daily">Open daily assessment history <ArrowRight size={15} /></Link>
            </section>
          </div>
          <EvidenceList e={evidence} />
          <Link className="workspace-link" to="/activity">See your activity timeline <ArrowRight size={16} /></Link>
        </div>
      )}
    </>
  );
}
