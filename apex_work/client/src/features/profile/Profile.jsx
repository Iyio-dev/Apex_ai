import {LearningChoice,OutcomeChoice} from '../LearningSharing';
import {AccountChoice} from '../Usage';
import {MIN_SUBJECTS,MAX_SUBJECTS,validSubjectCount} from "../../lib/subjectPolicy";
import { ReminderSettings } from "./ReminderSettings";
import { ApexLoader } from "../../components/ui/ApexLoader";
import React, { useEffect, useState } from "react";
import { api, errorText } from "../../api";
import { useLoad } from "../../hooks/useLoad";
import { Header } from "../../components/ui/Header";
import { Notice } from "../../components/ui/Notice";
export function Profile() {
  const { data, error: profileError, loading, refresh } = useLoad("/academic/profile"),
    { data: programmes, error: catalogueError, loading: loadingProgrammes } = useLoad("/academic/programmes"),
    [syllabusRecords, setSyllabusRecords] = useState([]),
    [form, setForm] = useState({
      programme: "",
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
        programme: data.programmeId || "",
        subjects: data.subjects || [],
        goal: data.goal || "",
        weeklyHours: data.weeklyHours ?? 14,
        strengths: data.strengths || [],
        weaknesses: data.weaknesses || [],
      });
  }, [data]);
  const currentProgramme = programmes?.find(option => option.id === form.programme);
  const subjects = currentProgramme?.subjects || [];
  const canSave = Boolean(currentProgramme) && validSubjectCount(form.subjects) &&
    form.subjects.every(subject => subjects.includes(subject));
  useEffect(() => {
    let active = true;
    setSyllabusRecords([]);
    if (canSave) api("/academic/syllabuses/preview", {method:"POST",body:{programme:form.programme,subjects:form.subjects}}).then(rows=>{if(active)setSyllabusRecords(rows);}).catch(e=>{if(active)setError(errorText(e));});
    return ()=>{active=false;};
  }, [canSave, form.programme, form.subjects]);
  const availableTopics = (Array.isArray(syllabusRecords) ? syllabusRecords : [])
    .flatMap(s => (s.topics || []).map(t => ({ id: t._id, name: t.name, subject: s.subject })));
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const changeProgramme = programme => {
    setSyllabusRecords([]);
    setError("");
    setSuccess("");
    setForm(f => ({ ...f, programme, subjects: [], strengths: [], weaknesses: [] }));
  };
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
      <Notice error={error || profileError || catalogueError} success={success} />
      {loading || loadingProgrammes ? (
        <ApexLoader message="Loading your academic profile" />
      ) : (
        <form className="panel max-w-3xl space-y-5" onSubmit={save}>
          <label className="block font-medium text-sm">
            Programme
            <select className="field mt-1" value={form.programme}
              onChange={e => changeProgramme(e.target.value)} required>
              <option value="" disabled>Choose your programme</option>
              {(programmes || []).map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          {currentProgramme && (
            <p className="muted" aria-live="polite">
              {currentProgramme.requiresLectureCoverage
                ? "OAU JUPEB follows your lecturers’ coverage. Only topics marked as taught are available."
                : currentProgramme.id === "general_jupeb"
                  ? "Choose JUPEB at any centre to study all available topics at your own pace."
                  : "JAMB and WAEC share one topic list. All available topics in your subjects are included."}
            </p>
          )}
          {currentProgramme && subjects.length < MIN_SUBJECTS &&
            <p className="muted">This programme doesn’t have enough subjects to choose from yet.</p>}
          <fieldset disabled={!currentProgramme || busy}>
            <legend className="font-medium text-sm mb-2">Select {MIN_SUBJECTS} or {MAX_SUBJECTS} subjects ({form.subjects.length}/{MAX_SUBJECTS})</legend>
            <p className="muted text-sm mb-3">You’ll keep your results and progress. If you’ve opened today’s assessment, your changes will apply to daily practice tomorrow.</p>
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
              placeholder="e.g. Revise algebra before Friday"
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
              <p className="muted text-sm mb-2">Choose from the available syllabus topics for your subjects.</p>
              <div className="max-h-56 overflow-y-auto grid sm:grid-cols-2 gap-2">
                {availableTopics.filter(t => form.subjects.includes(t.subject)).map(t => (
                  <label key={t.id} className="flex gap-2 items-start text-sm">
                    <input type="checkbox" checked={form[field].includes(t.name)}
                      onChange={e => update(field, e.target.checked ? [...form[field], t.name] : form[field].filter(name => name !== t.name))} />
                    <span>{t.name}<span className="block muted text-xs">{t.subject}</span></span>
                  </label>
                ))}
              </div>
              {!availableTopics.length && <p className="muted text-sm">{!canSave ? "Select available subjects first." : "No syllabus topics are available for this selection yet."}</p>}
            </fieldset>
          ))}
          <button className="btn" disabled={busy || !canSave || Boolean(profileError)}>
            {busy ? "Saving…" : "Save academic profile"}
          </button>
        </form>
      )}
      <ReminderSettings />
      <AccountChoice/>
      <LearningChoice/>
      <OutcomeChoice/>
    </>
  );
}
