import React from 'react';
import { BookOpen, CalendarDays, ClipboardCheck, Clock3, ListChecks, Target } from 'lucide-react';
import { Metric } from '../../components/ui/Metric';
import { prettyDate } from '../../lib/format';

export function ProgressCards({ stats, evidence, compact = false }) {
  const { activities, syllabus, learning, recentScores, studyMinutes } = stats;
  const latest = recentScores?.find(score => score.total > 0);
  const sessionTotal = activities.planned ?? activities.total;

  return (
    <div className="progress-cards">
      <Metric label="Sessions completed" value={sessionTotal ? activities.completed : '—'}
        detail={sessionTotal ? `Of ${sessionTotal} planned sessions, excluding skipped` : 'No sessions planned'} Icon={CalendarDays} />
      <Metric label="Study time logged" value={`${studyMinutes ?? 0} min`}
        detail="Time recorded in study plans" Icon={Clock3} />
      <Metric label="Latest daily score" value={latest?.total ? `${latest.score}/${latest.total}` : '—'}
        detail={latest?.total ? prettyDate(latest.submittedAt || latest.day) : 'No scored assessment in this selection'} Icon={ClipboardCheck} />
      {evidence.topics && <Metric label="Topics assessed independently"
        value={evidence.topics.length ? `${evidence.tested}/${evidence.topics.length}` : '—'}
        detail={evidence.topics.length ? 'Topics with eligible independent answers' : 'No topics available in this selection'} Icon={Target} />}
      {evidence.legacy && <Metric label="Topics with self-ratings" value={learning?.tracked ?? 0}
        detail="Ratings you saved from your study sessions or syllabus" Icon={Target} />}
      {!compact && evidence.topics && <>
        <Metric label="Demonstrated topics" value={evidence.demonstrated}
          detail="Supported by repeated assessment evidence" Icon={ListChecks} />
        <Metric label="Topics needing practice" value={evidence.weak.length}
          detail="Based on independent answers" Icon={Target} />
        <Metric label="Topic reviews due" value={evidence.due.length}
          detail="Due for a follow-up check" Icon={CalendarDays} />
      </>}
      {!compact && evidence.legacy && <Metric label="Topics rated 4 or 5" value={learning?.mastered ?? 0}
        detail="Based on your own ratings out of 5" Icon={ListChecks} />}
      {!compact && (evidence.programme ?? stats.programme) === 'oau_jupeb' &&
        <Metric label="Lecturer coverage" value={syllabus.total ? `${syllabus.covered}/${syllabus.total}` : '—'}
          detail={syllabus.total ? 'Syllabus topics marked as taught' : 'No syllabus topics available'} Icon={BookOpen} />}
    </div>
  );
}
