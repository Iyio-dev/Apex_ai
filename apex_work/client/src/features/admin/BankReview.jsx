import React, { useEffect, useMemo, useState } from "react";
import { api, errorText } from "../../api";
import { QuestionText } from "../../components/ui/QuestionText";
import { Button, Field, Input, Select } from "./adminUI";
const root = "/admin/learning-data/bank";
const post = (url, body) => api(root + url, { method: "POST", body });
const options = (values) =>
  values.map((v) => (
    <option key={v} value={v}>
      {v.replaceAll("_", " ")}
    </option>
  ));
const objectives = (t, id) => [
  ...new Set([
    ...(t?.objectives || []),
    ...(t?.subtopics?.find((s) => s._id === id)?.objectives || []),
  ]),
];
const label = (t) =>
  [t.programmeLabel, t.subject, t.courseCode, t.name, t._id.slice(-5)]
    .filter(Boolean)
    .join(" · ");

function ImportPanel({ topic, onDone }) {
  const [report, setReport] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  function download() {
    const subtopic = topic.subtopics[0]._id;
    const sample = {
      subject: topic.subject,
      topic: topic._id,
      text: "",
      options: ["", "", "", ""],
      correctAnswer: "",
      explanation: "",
      difficulty: "medium",
      metadata: {
        programme: topic.programmeId,
        subtopic,
        objective: objectives(topic, subtopic)[0] || "",
        origin: "manual",
        family: "",
        bloom: "apply",
        seconds: 90,
      },
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify([sample], null, 2)], {
        type: "application/json",
      }),
    );
    link.download = "APEX-question-template.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  async function read(file) {
    setReport(null);
    setError("");
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 900000)
        throw Error("Split the file into batches under 900 KB.");
      const rows = JSON.parse(await file.text());
      if (!Array.isArray(rows) || !rows.length || rows.length > 50)
        throw Error("Use a JSON array of 1–50 questions.");
      setReport({ ...(await post("/preview", { rows })), rows });
    } catch (e) {
      setError(
        e instanceof SyntaxError
          ? "Invalid JSON. Check the file and retry."
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }
  async function commit() {
    setBusy(true);
    setError("");
    try {
      const result = await post("/import", {
        rows: report.rows,
        preview: report.preview,
      });
      setReport(null);
      onDone(result.inserted + " questions added to pending review.");
    } catch (e) {
      setError(errorText(e));
      setReport(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel space-y-3 min-w-0">
      <h3 className="font-bold">Import questions</h3>
      <p className="muted">
        Select a topic above for a starter file. Use one JSON array of up to 50
        questions. Previewing saves nothing.
      </p>
      <Button secondary disabled={!topic?.subtopics?.length} onClick={download}>
        Download topic template
      </Button>
      <details>
        <summary className="cursor-pointer font-medium">
          File requirements and syllabus IDs
        </summary>
        <p className="muted">
          Supply four different options, exact answer text and an explanation.
          Use easy, medium, hard or extreme. Choose remember, understand, apply,
          analyse or evaluate. Use a lowercase family slug, such as
          linear-motion, and 5–7200 seconds.
        </p>
        <p className="muted">
          Origins are manual, ai_generated, adapted or past_question.
          Adaptations need a reference. Original papers require exam (JUPEB,
          JAMB or WAEC), numeric year, paper including subject, number as text
          and reference in metadata.
        </p>
        {topic?.subtopics.map((s) => (
          <div key={s._id} className="my-3 break-words">
            <b>{s.name}</b> <code className="break-all">{s._id}</code>
            {objectives(topic, s._id).map((o) => (
              <p key={o} className="muted">
                {o}
              </p>
            ))}
          </div>
        ))}
      </details>
      <input
        aria-label="Question JSON file"
        className="field"
        type="file"
        accept=".json,application/json"
        disabled={busy}
        onChange={(e) => {
          read(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="text-rose-600">
          {error}
        </p>
      )}
      {busy && <p role="status">Processing batch…</p>}
      {report && (
        <>
          <b>
            {report.valid} of {report.total} valid
          </b>
          <div className="max-h-72 overflow-auto text-sm">
            {report.rows.map((r, i) => (
              <div className="py-2 border-b break-words" key={i}>
                {i + 1}. {String(r?.subject || "")} ·{" "}
                {String(r?.text || "").slice(0, 180)}
                {report.errors
                  .filter((x) => x.row === i + 1)
                  .map((x) => (
                    <p key={x.message} className="text-rose-600">
                      {x.message}
                    </p>
                  ))}
                {report.warnings
                  .filter((x) => x.row === i + 1)
                  .map((x) => (
                    <p key={x.message}>{x.message}</p>
                  ))}
              </div>
            ))}
          </div>
          <Button disabled={busy || !!report.errors.length} onClick={commit}>
            Import into review queue
          </Button>
        </>
      )}
    </section>
  );
}

function History({ id }) {
  const [rows, show] = useState(null),
    [error, setError] = useState("");
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !rows)
          api(root + "/" + id + "/history")
            .then(show)
            .catch((e) => setError(errorText(e)));
      }}
    >
      <summary className="cursor-pointer">Previous versions</summary>
      {error ||
        (!rows
          ? "Loading…"
          : !rows.length
            ? "No earlier versions."
            : rows.map((r) => (
                <div className="text-sm border-t py-2" key={r.version}>
                  <strong>
                    v{r.version + 1} · {r.status}
                  </strong>{" "}
                  {r.note}
                  <p>
                    <QuestionText>{r.text}</QuestionText>
                  </p>
                  <p>
                    {r.options?.map((option, index) => (
                      <React.Fragment key={index}>
                        {index > 0 && " · "}
                        <QuestionText>{option}</QuestionText>
                      </React.Fragment>
                    ))}
                  </p>
                  <p>Key · <QuestionText>{r.correctAnswer}</QuestionText></p>
                  <p><QuestionText>{r.explanation}</QuestionText></p>
                  <p>
                    {[
                      r.metadata?.objective,
                      r.metadata?.origin,
                      r.metadata?.reference,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              )))}
    </details>
  );
}
function Classification({ q, t, value, change }) {
  const [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  const m = value.metadata;
  const patch = (fields) => change({ ...value, metadata: { ...m, ...fields } });
  async function suggest() {
    setBusy(true);
    setMsg("");
    try {
      const { difficulty, ...fields } = await post(
        "/" + q._id + "/suggest",
        {},
      );
      change({ difficulty, metadata: { ...m, ...fields } });
      setMsg("Suggested values filled. Check them before approval.");
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset disabled={busy} className="min-w-0 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Subtopic">
          <Select
            value={m.subtopic || ""}
            onChange={(e) => patch({ subtopic: e.target.value, objective: "" })}
          >
            <option value="">Choose subtopic</option>
            {t?.subtopics.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Syllabus objective">
          <Select
            value={m.objective || ""}
            onChange={(e) => patch({ objective: e.target.value })}
          >
            <option value="">Choose objective</option>
            {options(objectives(t, m.subtopic))}
          </Select>
          {m.objective && <small>{m.objective}</small>}
        </Field>
        <Field label="Origin">
          <Select
            value={m.origin || "unknown"}
            onChange={(e) => {
              const { exam, year, paper, number, ...rest } = m;
              change({
                ...value,
                metadata: { ...rest, origin: e.target.value },
              });
            }}
          >
            {options([
              "unknown",
              "manual",
              "ai_generated",
              "adapted",
              "past_question",
            ])}
          </Select>
        </Field>
        <Field label="Source reference">
          <Input
            value={m.reference || ""}
            onChange={(e) => patch({ reference: e.target.value || undefined })}
          />
        </Field>
        {m.origin === "past_question" && (
          <>
            <Field label="Exam">
              <Select
                value={m.exam || ""}
                onChange={(e) => patch({ exam: e.target.value })}
              >
                <option value="">Choose exam</option>
                {options(
                  t?.programmeId === "oau_jupeb" ? ["JUPEB"] : ["JAMB", "WAEC"],
                )}
              </Select>
            </Field>
            {["year", "paper", "number"].map((k) => (
              <Field
                key={k}
                label={k === "paper" ? "Paper including subject" : k}
              >
                <Input
                  type={k === "year" ? "number" : "text"}
                  value={m[k] || ""}
                  onChange={(e) =>
                    patch({
                      [k]:
                        k === "year" ? Number(e.target.value) : e.target.value,
                    })
                  }
                />
              </Field>
            ))}
          </>
        )}
        <Field label="Question family">
          <Input
            placeholder="e.g. linear-motion"
            value={m.family || ""}
            onChange={(e) => patch({ family: e.target.value })}
          />
        </Field>
        <Field label="Bloom level">
          <Select
            value={m.bloom || ""}
            onChange={(e) => patch({ bloom: e.target.value })}
          >
            <option value="">Choose skill</option>
            {options([
              "remember",
              "understand",
              "apply",
              "analyse",
              "evaluate",
            ])}
          </Select>
        </Field>
        <Field label="Difficulty">
          <Select
            value={value.difficulty}
            onChange={(e) => change({ ...value, difficulty: e.target.value })}
          >
            {options(["easy", "medium", "hard", "extreme"])}
          </Select>
        </Field>
        <Field label="Expected seconds">
          <Input
            type="number"
            min="5"
            max="7200"
            value={m.seconds || ""}
            onChange={(e) => patch({ seconds: Number(e.target.value) })}
          />
        </Field>
      </div>
      <details>
        <summary className="cursor-pointer">Optional AI classification</summary>
        <p className="muted">
          Send this stem and its options to the configured AI provider for
          difficulty, time and Bloom suggestions. Check for private information
          first.
        </p>
        <Button secondary onClick={suggest}>
          {busy ? "Requesting…" : "Suggest classification"}
        </Button>
        {msg && <p role="status">{msg}</p>}
      </details>
    </fieldset>
  );
}

export default function BankReview({ syllabuses, refresh, edit }) {
  const topics = useMemo(
    () =>
      syllabuses.flatMap((s) =>
        s.topics.map((t) => ({
          ...t,
          subject: s.subject,
          programmeId: s.programmeId,
          programmeLabel: s.programmeLabel,
        })),
      ),
    [syllabuses],
  );
  const [topic, setTopic] = useState(""),
    [status, setStatus] = useState("pending"),
    [offset, setOffset] = useState(0),
    [target, setTarget] = useState(50);
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [msg, setMsg] = useState(""),
    [saving, setSaving] = useState(false),
    [reload, reloadNow] = useState(0);
  const [selected, select] = useState([]),
    [drafts, setDrafts] = useState({}),
    [note, setNote] = useState(""),
    [confirmed, confirm] = useState(false);
  const current = topics.find((x) => x._id === topic);
  useEffect(() => {
    let active = true;
    setError("");
    setData(null);
    select([]);
    setDrafts({});
    confirm(false);
    setNote("");
    const scope = topic ? "topic=" + topic : "";
    Promise.all([
      api(
        root +
          "?status=" +
          status +
          "&offset=" +
          offset +
          (topic ? "&" + scope : ""),
      ),
      api(root + "/coverage" + (scope ? "?" + scope : "")),
    ])
      .then(([page, coverage]) => {
        if (active) setData({ ...page, ...coverage });
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [topic, status, offset, reload]);
  const draft = (q) =>
    drafts[q._id] || {
      difficulty: q.difficulty,
      metadata: {
        ...q.metadata,
        programme: topics.find((t) => t._id === q.topic)?.programmeId,
      },
    };
  function done(message) {
    setMsg(message);
    setOffset(0);
    reloadNow((n) => n + 1);
    refresh();
  }
  async function decide(action) {
    setError("");
    setMsg("");
    setSaving(true);
    try {
      const items = data.rows
        .filter((q) => selected.includes(q._id))
        .map((q) => ({
          id: q._id,
          version: q.version,
          ...(action === "approve" ? draft(q) : {}),
        }));
      const res = await post("/review", {
        action,
        items,
        note: note.trim() || undefined,
        confirmed,
      });
      done(
        res.changed +
          (res.changed === 1
            ? " review decision saved."
            : " review decisions saved."),
      );
    } catch (e) {
      setError(
        e.code === "VALIDATION_ERROR"
          ? "Check the selected classifications, references and required fields."
          : errorText(e),
      );
    } finally {
      setSaving(false);
    }
  }
  const canReview = ["legacy", "pending"].includes(status);
  return (
    <fieldset disabled={saving} className="space-y-4 min-w-0">
      <section className="panel space-y-3">
        <h2 className="font-bold text-lg">Question coverage</h2>
        <Field label="Programme and topic">
          <Select
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t._id} value={t._id}>
                {label(t)}
              </option>
            ))}
          </Select>
        </Field>
        {data && (
          <>
            <div className="flex gap-2 flex-wrap">
              {Object.entries(data.totals).map(([k, n]) => (
                <Button
                  key={k}
                  secondary={status !== k}
                  onClick={() => {
                    setStatus(k);
                    setOffset(0);
                  }}
                >
                  {k} · {n}
                </Button>
              ))}
            </div>
            {topic && (
              <>
                <Field label="Planning target for this topic">
                  <Input
                    type="number"
                    min="0"
                    value={target}
                    onChange={(e) =>
                      setTarget(Math.max(0, Number(e.target.value)))
                    }
                  />
                </Field>
                <p>
                  {data.distinct} approved families ·{" "}
                  {Math.max(0, target - data.distinct)} more needed
                </p>
                <details>
                  <summary>Breakdown by objective, source and skill</summary>
                  {data.groups.map((g, i) => (
                    <p className="my-2 text-sm" key={i}>
                      {
                        current?.subtopics.find((s) => s._id === g.subtopic)
                          ?.name
                      }{" "}
                      · {g.objective} · {g.origin} · {g.bloom} · {g.difficulty}{" "}
                      · {g.families} families
                    </p>
                  ))}
                </details>
              </>
            )}
          </>
        )}
        <p className="muted">
          Legacy questions stay visible until edited or reviewed. Only approved
          families with current syllabus links count towards coverage.
        </p>
      </section>
      <ImportPanel
        topic={current}
        onDone={(m) => {
          setTopic("");
          setStatus("pending");
          done(m);
        }}
      />
      <section className="panel space-y-4">
        <div className="flex justify-between flex-wrap gap-2">
          <h2 className="font-bold text-lg capitalize">{status} questions</h2>
          <Button secondary onClick={() => reloadNow((x) => x + 1)}>
            Reload
          </Button>
        </div>
        {msg && <p role="status">{msg}</p>}
        {!data && !error && <p>Loading queue…</p>}
        {data && !data.rows.length && (
          <p className="muted">No questions on this page.</p>
        )}
        {data?.rows.map((q) => {
          const t = topics.find((t) => t._id === q.topic);
          return (
            <article
              key={q._id}
              className="rounded-xl border border-slate-300 p-3 space-y-2 break-words"
            >
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={selected.includes(q._id)}
                  onChange={(e) => {
                    confirm(false);
                    select(
                      e.target.checked
                        ? [...selected, q._id]
                        : selected.filter((x) => x !== q._id),
                    );
                  }}
                />
                <span className="text-sm">
                  {t ? label(t) : "Missing syllabus link"} · {q._id.slice(-6)} ·
                  v{q.version + 1}
                </span>
              </label>
              <div className="font-semibold">
                <QuestionText>{q.text}</QuestionText>
              </div>
              <Button secondary onClick={() => edit(q)}>
                Edit content
              </Button>{" "}
              <History id={q._id} />
              <ol className="list-decimal pl-6">
                {q.options.map((o, i) => (
                  <li key={i}>
                    <QuestionText>{o}</QuestionText>
                    {o === q.correctAnswer && <strong> ✓ Correct</strong>}
                  </li>
                ))}
              </ol>
              <p>
                <QuestionText>{q.explanation}</QuestionText>
              </p>
              {q.note && <p>Review note · {q.note}</p>}
              {canReview ? (
                <details>
                  <summary className="font-semibold cursor-pointer">
                    Review classification
                  </summary>
                  <Classification
                    q={q}
                    t={t}
                    value={draft(q)}
                    change={(value) => {
                      confirm(false);
                      setDrafts((x) => ({ ...x, [q._id]: value }));
                    }}
                  />
                </details>
              ) : (
                <p>
                  {[
                    q.metadata?.origin,
                    q.metadata?.exam,
                    q.metadata?.year,
                    q.metadata?.paper,
                    q.metadata?.number,
                    q.metadata?.reference,
                    q.metadata?.bloom,
                    q.metadata?.family,
                    q.metadata?.objective,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </article>
          );
        })}
        {data && (
          <div className="flex gap-3 items-center flex-wrap">
            <Button
              secondary
              disabled={!offset}
              onClick={() => setOffset(offset - 20)}
            >
              Previous
            </Button>
            {data.total} total
            <Button
              secondary
              disabled={offset + 20 >= data.total}
              onClick={() => setOffset(offset + 20)}
            >
              Next
            </Button>
          </div>
        )}
        {selected.length > 0 && (
          <div className="space-y-3">
            <strong>{selected.length} selected</strong>
            <Field label="Review note (required to reject or revoke)">
              <Input
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            {canReview ? (
              <>
                <label className="block">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => confirm(e.target.checked)}
                  />{" "}
                  I checked accuracy, classification, source, reuse rights and
                  privacy for each selection.
                </label>
                <div className="flex gap-2">
                  <Button
                    disabled={!confirmed}
                    onClick={() => decide("approve")}
                  >
                    Approve
                  </Button>
                  <Button
                    danger
                    disabled={!note.trim()}
                    onClick={() => decide("reject")}
                  >
                    Reject
                  </Button>
                </div>
              </>
            ) : status === "approved" ? (
              <Button
                danger
                disabled={!note.trim()}
                onClick={() => decide("revoke")}
              >
                Revoke
              </Button>
            ) : (
              <Button onClick={() => decide("resubmit")}>
                Return to pending
              </Button>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-rose-600">
            {error}
          </p>
        )}
      </section>
    </fieldset>
  );
}
