import React, { useEffect, useState } from "react";
import { Bell, Clock3 } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { api } from "../../api";

const SETTINGS_KEY = "apex-native-reminder-settings-v1";
const IDS_KEY = "apex-native-reminder-ids-v1";
const defaults = {
  dailyStudy: true,
  studyTime: "18:00",
  dailyAssessment: true,
  assessmentTime: "08:00",
  planSessions: true,
  sessionTime: "18:00",
};
const native = Capacitor.isNativePlatform();

function readSettings() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch {
    return defaults;
  }
}
function futureTime(time, dayOffset = 0) {
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  if (dayOffset || date <= new Date()) date.setDate(date.getDate() + dayOffset + (date <= new Date() && dayOffset === 0 ? 1 : 0));
  return date;
}
function activityTime(activity, sessionTime) {
  const [hour, minute] = sessionTime.split(":").map(Number);
  const date = new Date(activity.date);
  date.setHours(hour, minute, 0, 0);
  date.setMinutes(date.getMinutes() - 15);
  return date;
}
function notificationId(value) {
  let hash = 2166136261;
  for (const character of value) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return (Math.abs(hash) % 1900000000) + 1000;
}

export function ReminderSettings() {
  const [settings, setSettings] = useState(readSettings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!native) return;
    let active = true;
    LocalNotifications.checkPermissions().then((permission) => {
      if (active && permission.display === "granted") {
        const saved = readSettings();
        if (Object.values(saved).some((value) => value === true)) sync(saved, false).catch(() => {});
      }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const sync = async (next, requestPermission = true) => {
    if (!native) throw new Error("Reminders are available in the APEX Android app.");
    const enabled = next.dailyStudy || next.dailyAssessment || next.planSessions;
    if (!enabled) {
      const ids = JSON.parse(localStorage.getItem(IDS_KEY) || "[]");
      if (ids.length) await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) });
      localStorage.setItem(IDS_KEY, "[]");
      return;
    }
    let permission = await LocalNotifications.checkPermissions();
    if (permission.display !== "granted" && requestPermission) permission = await LocalNotifications.requestPermissions();
    if (permission.display !== "granted") throw new Error("Allow notifications for APEX in Android settings to turn reminders on.");

    const previous = JSON.parse(localStorage.getItem(IDS_KEY) || "[]");
    if (previous.length) await LocalNotifications.cancel({ notifications: previous.map((id) => ({ id })) });

    const notifications = [];
    if (next.dailyStudy) notifications.push({
      id: 810001,
      title: "Time for your APEX study session",
      body: "Your daily study reminder is here. Open APEX and keep moving toward your goal.",
      schedule: { at: futureTime(next.studyTime), repeats: true, every: "day" },
      isExactNotification: false,
    });
    if (next.dailyAssessment) notifications.push({
      id: 810002,
      title: "Your APEX daily assessment is ready",
      body: "Take today’s five-question assessment and keep track of your progress.",
      schedule: { at: futureTime(next.assessmentTime), repeats: true, every: "day" },
      isExactNotification: false,
    });

    if (next.planSessions) {
      const response = await api("/academic/plans");
      const plans = response?.results || [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (const plan of plans) {
        for (const activity of plan.activities || []) {
          if (activity.status !== "scheduled" || activity.continued) continue;
          const at = activityTime(activity, next.sessionTime);
          if (at <= new Date() || at < today || notifications.length >= 60) continue;
          notifications.push({
            id: notificationId(String(activity._id)),
            title: "Your APEX study session starts soon",
            body: activity.title || "Open your study plan and get ready to study.",
            schedule: { at },
            isExactNotification: false,
          });
        }
      }
    }

    if (notifications.length) await LocalNotifications.schedule({ notifications });
    localStorage.setItem(IDS_KEY, JSON.stringify(notifications.map(({ id }) => id)));
  };

  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }));
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await sync(settings);
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      setMessage("Your APEX reminders are saved on this device.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save reminders.");
    } finally {
      setBusy(false);
    }
  };

  const timeField = (label, field) => (
    <label className="block text-sm">
      {label}
      <input className="field mt-1" type="time" value={settings[field]} disabled={!settings[
        field === "studyTime" ? "dailyStudy" : field === "assessmentTime" ? "dailyAssessment" : "planSessions"
      ]} onChange={(event) => update(field, event.target.value)} />
    </label>
  );

  return (
    <section className="panel max-w-3xl space-y-4" aria-labelledby="apex-reminders-title">
      <div className="flex items-start gap-3">
        <span className="activity-symbol"><Bell size={20} /></span>
        <div>
          <h2 id="apex-reminders-title" className="font-bold text-lg">Study reminders</h2>
          <p className="muted text-sm">Choose reminders for this device. Android may ask you to allow notifications.</p>
        </div>
      </div>
      {!native && <p className="muted text-sm">Notification scheduling is available in the APEX Android app.</p>}
      <form className="space-y-4" onSubmit={save}>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span><strong>Daily study reminder</strong><span className="block muted">A reminder each day at your chosen time.</span></span>
          <input type="checkbox" checked={settings.dailyStudy} disabled={!native} onChange={(event) => update("dailyStudy", event.target.checked)} />
        </label>
        {timeField("Daily study reminder time", "studyTime")}
        <label className="flex items-center justify-between gap-3 text-sm">
          <span><strong>Daily assessment reminder</strong><span className="block muted">A reminder each day to complete your assessment.</span></span>
          <input type="checkbox" checked={settings.dailyAssessment} disabled={!native} onChange={(event) => update("dailyAssessment", event.target.checked)} />
        </label>
        {timeField("Daily assessment reminder time", "assessmentTime")}
        <label className="flex items-center justify-between gap-3 text-sm">
          <span><strong>Study-plan session reminders</strong><span className="block muted">Remind me 15 minutes before sessions on my plan dates.</span></span>
          <input type="checkbox" checked={settings.planSessions} disabled={!native} onChange={(event) => update("planSessions", event.target.checked)} />
        </label>
        {timeField("Usual study session start time", "sessionTime")}
        <p className="muted text-xs">Study plans currently set a date, not a start time. Session reminders use this usual start time and fire 15 minutes before it. Times follow this phone’s local clock.</p>
        <button className="btn" disabled={!native || busy}><Clock3 size={16} className="mr-2" />{busy ? "Saving…" : "Save reminders"}</button>
        {message && <p role="status" className="text-sm">{message}</p>}
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      </form>
    </section>
  );
}
