import {MIN_SUBJECTS,MAX_SUBJECTS,validSubjectCount} from "../../lib/subjectPolicy";
import { ApexLoader } from "../../components/ui/ApexLoader";
import React, { createContext, useContext, useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { LayoutDashboard, BookOpen, CalendarDays, ClipboardCheck, ChartNoAxesCombined, UserRound, BrainCircuit, LogOut, Menu, Plus, ArrowRight, CheckCircle2, Clock3, Target, Trash2, RefreshCw } from "lucide-react";
import { api, errorText } from "../../api";
import { useLoad } from "../../hooks/useLoad";
import { Header } from "../../components/ui/Header";
import { Metric } from "../../components/ui/Metric";
import { Notice } from "../../components/ui/Notice";
import { subjects, dateISO, prettyDate, cls } from "../../lib/format";
export function Profile() {
  const { data, loading, refresh } = useLoad("/academic/profile"),
    [syllabusRecords, setSyllabusRecords] = useState([]),
    [form, setForm] = useState({
      programme: "OAU JUPEB",
      subjects: [],
      goal: "",
      weeklyHours: 14,
      strengths: [],
      weaknesses: [],
    }),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data)
      setForm({
        programme: data.programme || "OAU JUPEB",
        subjects: data.subjects || [],
        goal: data.goal || "",
        weeklyHours: data.weeklyHours ?? 14,
        strengths: data.strengths || [],
        weaknesses: data.weaknesses || [],
      });
  }, [data]);
  useEffect(() => {
    let active = true;
    setSyllabusRecords([]);
    if (validSubjectCount(form.subjects)) api("/academic/syllabuses/preview", {method:"POST",body:{programme:form.programme,subjects:form.subjects}}).then(rows=>{if(active)setSyllabusRecords(rows);}).catch(e=>{if(active)setError(errorText(e));});
    return ()=>{active=false;};
  }, [form.programme, form.subjects]);
  const availableTopics = (Array.isArray(syllabusRecords) ? syllabusRecords : [])
    .flatMap(s => (s.topics || []).filter(t => t.lectureCovered === true).map(t => ({ id: t._id, name: t.name, subject: s.subject })));
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api("/academic/profile", {
        method: "PUT",
        body: {
          programme: form.programme,
          subjects: form.subjects,
          goal: form.goal,
          weeklyHours: Number(form.weeklyHours),
          strengths: form.strengths,
          weaknesses: form.weaknesses,
        },
      });
      setSuccess("Profile saved.");
      refresh();

    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Header
        title="Academic profile"
        subtitle="Set your subjects, goals and available study time."
      />
      <Notice error={error} success={success} />
      {loading ? (
        <ApexLoader message="Loading your academic profile" />
      ) : (
        <form className="panel max-w-3xl space-y-5" onSubmit={save}>
          <label className="block font-medium text-sm">
            Programme
            <input
              className="field mt-1"
              value={form.programme}
              onChange={(e) => update("programme", e.target.value)}
              required
            />
          </label>
          <fieldset>
            <legend className="font-medium text-sm mb-2">Select {MIN_SUBJECTS} or {MAX_SUBJECTS} subjects ({form.subjects.length}/{MAX_SUBJECTS})</legend>
            <p className="muted text-sm mb-3">Changing subjects keeps previous results and progress. Unsubmitted assessments tied to removed topics may no longer be available.</p>
            <div className="flex flex-wrap gap-4">
              {subjects.map((s) => (
                <label key={s} className="flex gap-2 items-center">
                  <input
                    type="checkbox"
                    checked={form.subjects.includes(s)}
                    disabled={!form.subjects.includes(s) && form.subjects.length >= MAX_SUBJECTS}
                    onChange={(e) =>
                      update(
                        "subjects",
                        e.target.checked
                          ? [...form.subjects, s]
                          : form.subjects.filter((x) => x !== s),
                      )
                    }
                  />
                  {s}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block font-medium text-sm">
            Academic goal
            <textarea
              className="field mt-1"
              rows="3"
              maxLength="500"
              value={form.goal}
              onChange={(e) => update("goal", e.target.value)}
              placeholder="e.g. Complete core topics before the final examination"
            />
          </label>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block font-medium text-sm">
              Study hours per week
              <input
                type="number"
                min="0"
                max="168"
                step="0.5"
                className="field mt-1"
                value={form.weeklyHours}
                onChange={(e) => update("weeklyHours", e.target.value)}
              />
            </label>
          </div>
          {["strengths", "weaknesses"].map(field => (
            <fieldset key={field}>
              <legend className="font-medium text-sm mb-2">{field === "strengths" ? "Strong topics" : "Weak topics"}</legend>
              <p className="muted text-sm mb-2">Select only topics your lecturer has covered.</p>
              <div className="max-h-56 overflow-y-auto grid sm:grid-cols-2 gap-2">
                {availableTopics.filter(t => form.subjects.includes(t.subject)).map(t => (
                  <label key={t.id} className="flex gap-2 items-start text-sm">
                    <input type="checkbox" checked={form[field].includes(t.name)}
                      onChange={e => update(field, e.target.checked ? [...form[field], t.name] : form[field].filter(name => name !== t.name))} />
                    <span>{t.name}<span className="block muted text-xs">{t.subject}</span></span>
                  </label>
                ))}
              </div>
              {!availableTopics.length && <p className="muted text-sm">{!validSubjectCount(form.subjects) ? "Select three or four subjects first." : "No lecturer-covered topics available for your selection yet."}</p>}
            </fieldset>
          ))}
          <button className="btn" disabled={busy || !validSubjectCount(form.subjects)}>
            {busy ? "Saving…" : "Save academic profile"}
          </button>
        </form>
      )}
    </>
  );
}
