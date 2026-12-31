import { ProfileMessage } from '../../components/ui/ProfileMessage';
import {RevisionReminders} from "./RevisionReminders";
import React, { useEffect, useState } from "react";
import { Bell, Clock3 } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { api } from "../../api";

class ReminderError extends Error {}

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
function activityTime(activity, sessionTime) {
  const [hour, minute] = sessionTime.split(":").map(Number);
  const [year, month, day] = String(activity.date).slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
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
    if (!native) throw new ReminderError("Reminders are available in the APEX Android app.");
    const enabled = next.dailyStudy || next.dailyAssessment || next.planSessions;
    if (!enabled) {
      const ids = JSON.parse(localStorage.getItem(IDS_KEY) || "[]");
      if (ids.length) await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) });
      localStorage.setItem(IDS_KEY, "[]");
      return;
    }
    let permission = await LocalNotifications.checkPermissions();
    if (permission.display !== "granted" && requestPermission) permission = await LocalNotifications.requestPermissions();
    if (permission.display !== "granted") throw new ReminderError("Allow notifications for APEX in Android settings to turn reminders on.");
    const enabledState = await LocalNotifications.areEnabled();
    if (!enabledState.value) throw new ReminderError("Notifications are turned off for APEX in Android settings. Turn them on, then save reminders again.");

    const previous = JSON.parse(localStorage.getItem(IDS_KEY) || "[]");
    if (previous.length) await LocalNotifications.cancel({ notifications: previous.map((id) => ({ id })) });

    const notifications = [];
    if (next.dailyStudy) notifications.push({
      id: 810001,
      title: "Time for your APEX study session",
      body: "Open your plan to see what to study today.",
      schedule: { on: { hour: Number(next.studyTime.slice(0, 2)), minute: Number(next.studyTime.slice(3, 5)) }, repeats: true },
      isExactNotification: false,
      allowWhileIdle: true,
    });
    if (next.dailyAssessment) notifications.push({
      id: 810002,
      title: "Daily practice reminder",
      body: "Have you answered today’s questions?",
      schedule: { on: { hour: Number(next.assessmentTime.slice(0, 2)), minute: Number(next.assessmentTime.slice(3, 5)) }, repeats: true },
      isExactNotification: false,
      allowWhileIdle: true,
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
      allowWhileIdle: true,
          });
        }
      }
    }

    if (notifications.length) await LocalNotifications.schedule({ notifications });
    const pending = await LocalNotifications.getPending();
    const pendingIds = new Set((pending.notifications || []).map(({ id }) => id));
    const scheduledCount = notifications.filter(({ id }) => pendingIds.has(id)).length;
    if (scheduledCount !== notifications.length) throw new ReminderError("Android did not keep all reminders scheduled. Check APEX notification settings and try again.");
    localStorage.setItem(IDS_KEY, JSON.stringify(notifications.map(({ id }) => id)));
    return scheduledCount;
  };

  const sendTest = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      let permission = await LocalNotifications.checkPermissions();
      if (permission.display !== "granted") permission = await LocalNotifications.requestPermissions();
      if (permission.display !== "granted") throw new ReminderError("Allow notifications for APEX in Android settings, then try the test again.");
      const enabledState = await LocalNotifications.areEnabled();
      if (!enabledState.value) throw new ReminderError("Notifications are turned off for APEX in Android settings.");
      await LocalNotifications.cancel({ notifications: [{ id: 810099 }] });
      await LocalNotifications.schedule({ notifications: [{
        id: 810099,
        title: "APEX test notification",
        body: "Notifications are working on this phone.",
        schedule: { at: new Date(Date.now() + 5000) },
        isExactNotification: false,
        allowWhileIdle: true,
      }] });
      setMessage("Test notification scheduled. It should appear in about 5 seconds.");
    } catch (reason) {
      setError(reason instanceof ReminderError ? reason.message : "Could not schedule a test notification.");
    } finally {
      setBusy(false);
    }
  };

  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }));
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const scheduledCount = await sync(settings);
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      window.dispatchEvent(new Event("apex:revision-sync"));
      setMessage(`${scheduledCount} APEX reminder${scheduledCount === 1 ? "" : "s"} scheduled on this phone.`);
    } catch (reason) {
      setError(reason instanceof ReminderError ? reason.message : "Could not save reminders.");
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
    <section className="panel max-w-3xl space-y-4 mt-5" aria-labelledby="apex-reminders-title">
      <div className="flex items-start gap-3">
        <span className="activity-symbol"><Bell size={20} /></span>
        <div>
          <h2 id="apex-reminders-title" className="font-bold text-lg">Study reminders</h2>
          <p className="muted text-sm">Choose reminders for this device. Android may ask you to allow notifications.</p>
        </div>
      </div>
      {!native && <p className="muted text-sm">Open the APEX Android app to set reminders.</p>}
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
        <p className="muted text-xs">We’ll remind you 15 minutes before this time on each planned study day, using your phone’s clock. Save your reminders again after editing your plan.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={!native || busy}><Clock3 size={16} className="mr-2" />{busy ? "Saving…" : "Save reminders"}</button>
          <button type="button" className="btn-secondary" disabled={!native || busy} onClick={sendTest}>Send test notification</button>
        </div>
        {message && <p role="status" className="text-sm">{message}</p>}
        {error && <p role="alert" className="text-sm text-rose-600"><ProfileMessage message={error} /></p>}
      </form>
      <RevisionReminders/>
    </section>
  );
}
