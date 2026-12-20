import {addCalendarDays,dateKey} from "../utils/date.js";
import {allowedDate} from "./studyScheduleEngine.js";

export function recoveryDates(plan, activity, minutes, today=dateKey()) {
  const prefs=plan.preferences || {};
  const start=prefs.start || dateKey(plan.createdAt);
  const week=date=>Math.floor((Date.parse(date)-Date.parse(start))/604800000);
  const daily=new Map(), weekly=new Map();
  for(const item of plan.activities){
    const day=dateKey(item.date);
    const used=item===activity ? item.estimatedMinutes-minutes
      : item.status==="skipped" ? 0 : item.estimatedMinutes;
    daily.set(day,(daily.get(day)||0)+used);
    weekly.set(week(day),(weekly.get(week(day))||0)+used);
  }
  const dates=[];
  for(let i=0;i<30;i++){
    const day=addCalendarDays(today,i);
    if(day===dateKey(activity.date) || !allowedDate(day,prefs))continue;
    if((daily.get(day)||0)+minutes>(prefs.minutesPerDay||Infinity))continue;
    if((weekly.get(week(day))||0)+minutes>(prefs.weeklyMinutes||Infinity))continue;
    dates.push(day);
  }
  return dates;
}
