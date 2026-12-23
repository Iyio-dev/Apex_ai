import {activityFocus} from "./activityFocus.js";
import { addCalendarDays } from "../utils/date.js";

export function allowedDate(date, preferences = {}) {
  const weekday = new Date(date + "T12:00:00Z").getUTCDay();
  return (!preferences.deadlineDate || date < preferences.deadlineDate)
    && (!preferences.studyDates || preferences.studyDates.includes(date))
    && !preferences.breakDays?.includes(weekday)
    && (preferences.availability !== "Weekends" || weekday === 0 || weekday === 6);
}

export function availableSlots(start, preferences) {
  return Array.from({length: preferences.days}, (_, day) => day)
    .filter(day => allowedDate(addCalendarDays(start, day), preferences));
}

export function scheduleSessions({ sessions, candidates, preferences, start, maxPerDay, weeklyMinutes }) {
  const byId = new Map(candidates.map(t => [String(t.topic._id), t]));
  const usage = new Map();
  const weekly = new Map();
  const usedTopics = new Set();
  const activities = [];
  const availableDays = availableSlots(start, preferences);
  if (!availableDays.length) return [];
  // Reserve one slot per selected topic before allocating repeats.
  const queue = [...sessions];
  if (preferences.focusTopicIds?.length || preferences.studyDates?.length || preferences.deadlineDate) {
    const ordered = preferences.focusTopicIds?.length
      ? [...new Set(preferences.focusTopicIds)].filter(id => byId.has(id))
      : [...byId.keys()];
    const slots = availableDays.length;
    queue.length = 0;
    for (let index = 0; index < slots && ordered.length; index++) {
      const topicId = ordered[index % ordered.length];
      const day = availableDays[index % availableDays.length];
      const matches = sessions.filter(session => String(session.topicId) === topicId);
      const suggestion = matches.find(session => session.day === day) || (matches.length ? matches[Math.floor(index / ordered.length) % matches.length] : undefined);
      queue.push({...suggestion, topicId, day, minutes:maxPerDay,
        priority:suggestion?.priority || (byId.get(topicId).weak ? "high" : "medium")});
    }
  }
  for (const session of queue) {
    const topic = byId.get(String(session.topicId));
    if (!topic) continue;
    const minutes = Math.min(maxPerDay, weeklyMinutes, Math.max(15, Math.floor(Number(session.minutes) || 45)));
    const preferred = Number.isInteger(session.day) ? session.day : availableDays[0];
    const ordered = [...availableDays].sort((a,b) => Math.abs(a-preferred)-Math.abs(b-preferred) || a-b);
    const day = ordered.find(d => (usage.get(d)||0)+minutes <= maxPerDay && (weekly.get(Math.floor(d/7))||0)+minutes <= weeklyMinutes && !usedTopics.has(`${d}:${session.topicId}`));
    if (day === undefined) continue;
    usage.set(day,(usage.get(day)||0)+minutes);
    const week=Math.floor(day/7);
    weekly.set(week,(weekly.get(week)||0)+minutes);
    usedTopics.add(`${day}:${session.topicId}`);
    const syllabusObjectives=[...new Set([...(topic.topic.objectives||[]),...(topic.topic.subtopics||[]).flatMap(s=>s.objectives||[])])].slice(0,3);
    const requestedObjectives=Array.isArray(session.objectives)?session.objectives.filter(x=>typeof x==="string"&&x.trim()).slice(0,3):[];
    const objectives=requestedObjectives.length?requestedObjectives:syllabusObjectives;
    activities.push({day,subject:topic.subject,topic:topic.topic._id,title:`Study ${topic.topic.name}`,estimatedMinutes:minutes,priority:["low","medium","high"].includes(session.priority)?session.priority:"medium",personalObjectives:objectives,interestNote:preferences.interestNote||""});
  }
  activities.sort((a,b)=>a.day-b.day);
  const focused=activityFocus(activities,[{topics:candidates.map(candidate=>candidate.topic)}]);
  return focused.map(({assignedFocus,focusKind,...activity})=>({
    ...activity,personalSubtopics:focusKind==="Subtopics"?assignedFocus:[]
  }));
}

export function fallbackSessions(candidates, preferences, maxPerDay) {
  return Array.from({length:Math.min(100,Math.max(candidates.length,preferences.days))},(_,i)=>{
    const t=candidates[i%candidates.length];
    const focus=t.evidence?.focus;
    const objectives=focus?[("Study "+focus).slice(0,220),"Try a fresh question without notes and correct any mistakes."]:undefined;
    return {objectives,topicId:String(t.topic._id),day:i%preferences.days,minutes:Math.min(60,maxPerDay),priority:t.weak?"high":"medium"};
  });
}
