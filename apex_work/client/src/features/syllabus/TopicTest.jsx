import React, { useState, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Clock3, CheckCircle2 } from "lucide-react";
import { api, errorText } from "../../api";
import { useLoad } from "../../hooks/useLoad";
import { Header } from "../../components/ui/Header";
import { Notice } from "../../components/ui/Notice";
import { QuestionText } from "../../components/ui/QuestionText";
import { ApexLoader } from "../../components/ui/ApexLoader";

export function TopicTest() {
  const { topic } = useParams();
  return <Topic key={topic} path={"/academic/diagnostics/" + topic} />;
}

function Topic({ path }) {
  const { data, error, loading, refresh } = useLoad(path);
  const [attempt, setAttempt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef(null);
  function home() {
    request.current = null;
    setMessage("");
    setAttempt(null);
    refresh();
  }
  async function open(id, count) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (!id) request.current ??= { requestId: crypto.randomUUID(), count };
      const result = id
        ? await api(path + "/" + id)
        : await api(path, { method: "POST", body: request.current });
      if (result.ready === false) {
        home();
        setMessage(
          "The available questions have changed. Check the new count.",
        );
        return;
      }
      request.current = null;
      setAttempt(result);
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="max-w-3xl mx-auto space-y-4 [overflow-wrap:anywhere]">
      <Link
        className="inline-flex items-center gap-2 text-sm font-semibold"
        to="/syllabus"
      >
        <ArrowLeft size={16} /> Syllabus
      </Link>
      <Header
        title={data?.name || "Test your understanding"}
        subtitle={data ? data.subject + " · Topic test" : "Topic test"}
      />
      <Notice error={message || error} />
      {(message || error) && (
        <button className="btn-secondary" onClick={home}>
          Refresh topic
        </button>
      )}
      {loading ? (
        <ApexLoader message="Checking available questions" />
      ) : error ? null : attempt?.state === "active" ? (
        <Attempt
          key={attempt.setId}
          initial={attempt}
          path={path + "/" + attempt.setId}
          finish={setAttempt}
          home={home}
        />
      ) : attempt ? (
        <Results result={attempt} home={home} />
      ) : (
        data && <Start data={data} busy={busy} open={open} />
      )}
    </div>
  );
}

function Start({ data, busy, open }) {
  const { suggested, report, history, active } = data;
  const [params]=useSearchParams();
  const brief=params.get("session")==="1";
  const count = Math.min(brief?3:suggested, report.selectable);
  const resume = active && !active.invalid;
  return (
    <>
      <section className="panel space-y-4">
        <h3 className="text-xl font-bold">
          {resume
            ? "Continue your test"
            : history.length
              ? "Try a fresh set"
              : "Test your understanding"}
        </h3>
        {active?.invalid && (
          <p role="status">
            A question changed. Your unfinished test won’t be scored.
          </p>
        )}
        {resume ? (
          <>
            <p>
              {active.answered} of {active.total} answers saved
            </p>
            <button
              className="btn"
              disabled={busy}
              onClick={() => open(active.setId)}
            >
              Resume test
            </button>
          </>
        ) : count > 0 ? (
          <>
            <p className="flex gap-2 items-center">
              <Clock3 size={17} /> About{" "}
              {Math.max(1, Math.ceil(report.estimatedSeconds * count / Math.max(1, Math.min(suggested,report.selectable)) / 60))} min ·
              Untimed
            </p>
            <p>
              {count < (brief?3:suggested)
                ? "Only " + count + " fresh questions remain in this topic. "
                : ""}
              Answers save as you go. You can pause and come back before
              submitting.
            </p>
            {brief?<p className="muted">This short check samples the topic. It counts toward your learning history.</p>:!!report.coverage.gaps.length && (
              <p className="muted">
                This set may leave {report.coverage.gaps.length} areas untested.
              </p>
            )}
            <button
              className="btn"
              disabled={busy}
              onClick={() => open(null, count)}
            >
              {busy
                ? "Preparing…"
                : (history.length ? "Retake" : "Start") +
                  " · " +
                  count +
                  (count === 1 ? " question" : " questions")}
            </button>
          </>
        ) : (
          <p>
            {report.matchingFamilies
              ? "You’ve used all the fresh questions for this topic. Review your answers or try another topic."
              : "There are no reviewed questions for this topic yet. You can keep studying and try again later."}
          </p>
        )}
      </section>
      {history.length > 0 && (
        <section className="panel space-y-3">
          <h3 className="font-bold text-lg">Recent attempts</h3>
          {history.map((h) => (
            <div
              key={h.setId}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <span>
                {new Date(h.submittedAt).toLocaleString("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
              <strong>
                {h.score}/{h.total}
              </strong>
              <button
                className="btn-secondary"
                disabled={busy}
                onClick={() => open(h.setId)}
              >
                Review
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function Attempt({ initial, path, finish, home }) {
  const [answers, setAnswers] = useState(initial.answers);
  const [revision, setRevision] = useState(initial.revision);
  const [index, setIndex] = useState(
    Math.max(0, initial.answers.indexOf(null)),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [unsaved, setUnsaved] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const answered = answers.filter((x) => x !== null).length;
  const q = initial.questions[index];
  async function save(next) {
    if (busy) return;
    setBusy(true);
    setError("");
    setUnsaved(true);
    setAnswers(next);
    try {
      const saved = await api(path, {
        method: "PUT",
        body: { revision, answers: next },
      });
      setRevision(saved.revision);
      setUnsaved(false);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (busy || unsaved) return;
    setBusy(true);
    setError("");
    try {
      finish(
        await api(path + "/submit", { method: "POST", body: { revision } }),
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const blocked = busy || unsaved;
  return (
    <section className="panel space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <strong>
          {answered} of {answers.length} answered
        </strong>
        <span className="muted" role="status">
          {busy
            ? confirm
              ? "Marking…"
              : "Saving…"
            : unsaved
              ? "Answer not saved"
              : revision
                ? "Saved"
                : "Untimed"}
        </span>
      </div>
      <progress
        aria-label="Answers selected"
        className="w-full h-2 accent-blue-600"
        value={answered}
        max={answers.length}
      />
      <Notice error={error} />
      {error && (
        <div className="flex gap-2 flex-wrap">
          {unsaved && (
            <button className="btn" onClick={() => save(answers)}>
              Retry save
            </button>
          )}
          <button className="btn-secondary" onClick={home}>
            Reload saved test
          </button>
        </div>
      )}
      {confirm ? (
        <>
          <h3 className="font-bold text-xl">Submit all {answered} answers?</h3>
          <p>
            Once you submit, your choices are locked and you can review the
            solutions.
          </p>
          <div className="flex gap-2 flex-wrap">
            <button
              className="btn-secondary"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Check answers
            </button>
            <button className="btn" disabled={blocked} onClick={submit}>
              Submit test
            </button>
          </div>
        </>
      ) : (
        <>
          <fieldset
            className="space-y-3 min-w-0"
            disabled={blocked}
            key={index}
          >
            <legend className="review-status">
              Question {index + 1} of {answers.length}
            </legend>
            <h3 className="text-lg font-semibold">
              <QuestionText>{q.text}</QuestionText>
            </h3>
            {q.options.map((o, j) => (
              <label key={j} className="practice-choice">
                <input
                  type="radio"
                  name="choice"
                  checked={answers[index] === j}
                  onChange={() =>
                    save(answers.map((a, i) => (i === index ? j : a)))
                  }
                />
                <span className="font-bold">{"ABCD"[j]}.</span>
                <QuestionText>{o}</QuestionText>
              </label>
            ))}
          </fieldset>
          <div className="flex gap-2 justify-between flex-wrap">
            <button
              className="btn-secondary"
              disabled={blocked || !index}
              onClick={() => setIndex(index - 1)}
            >
              Previous
            </button>
            {index < answers.length - 1 ? (
              <button
                className="btn"
                disabled={blocked}
                onClick={() => setIndex(index + 1)}
              >
                Next
              </button>
            ) : answered < answers.length ? (
              <button
                className="btn"
                disabled={blocked}
                onClick={() => setIndex(answers.indexOf(null))}
              >
                Next unanswered
              </button>
            ) : null}
            {answered === answers.length && (
              <button
                className="btn"
                disabled={blocked}
                onClick={() => setConfirm(true)}
              >
                Finish test
              </button>
            )}
          </div>
          <nav aria-label="Questions" className="flex flex-wrap gap-2">
            {answers.map((a, i) => (
              <button
                key={i}
                className={i === index ? "btn" : "btn-secondary"}
                disabled={blocked}
                aria-current={index === i ? "step" : undefined}
                aria-label={
                  "Question " + (i + 1) + (a !== null ? ", answered" : "")
                }
                onClick={() => setIndex(i)}
              >
                {i + 1}
                {a !== null && <CheckCircle2 size={14} />}
              </button>
            ))}
          </nav>
          <button className="btn-secondary" disabled={blocked} onClick={home}>
            Pause and return
          </button>
        </>
      )}
    </section>
  );
}

function Results({ result, home }) {
  const { score, total, review, breakdown, coverage } = result;
  const missed = review.find((q) => !q.withdrawn && !q.correct);
  return (
    <>
      <section className="panel space-y-3">
        <p className="muted">
          Test score ·{" "}
          {new Date(result.submittedAt).toLocaleDateString("en-GB")}
        </p>
        <h3 className="text-3xl font-bold">
          {score}/{total} · {Math.round((score / total) * 100)}%
        </h3>
        <p>
          {missed
            ? "Revise " +
              missed.subtopic +
              " and try a fresh question on this objective."
            : "Try a fresh set after a few days to check what you remember."}
        </p>
        {result.previous && (
          <p className="muted">
            {result.previous.comparable
              ? "Previous score on a similar set · " +
                result.previous.score +
                "/" +
                result.previous.total
              : "The question mix or availability changed. Compare the individual skills instead of the totals."}
          </p>
        )}
        {missed && <p className="font-semibold">{missed.objective}</p>}
        {review.some((q) => q.withdrawn) && (
          <p>
            Some questions have changed. Your original score is preserved. The
            breakdown excludes withdrawn questions.
          </p>
        )}
        <button className="btn" onClick={home}>
          Retake options and history
        </button>
      </section>
      <section className="panel space-y-3">
        <h3 className="text-lg font-bold">What you tested</h3>
        {Object.entries(breakdown).map(([key, rows]) => (
          <details key={key} open={key === "subtopic"}>
            <summary className="font-semibold cursor-pointer">
              {
                {
                  subtopic: "Subtopics",
                  objective: "Objectives",
                  bloom: "Thinking skills",
                  difficulty: "Difficulty",
                }[key]
              }
            </summary>
            {rows.map((r) => (
              <div className="flex gap-3 justify-between mt-2" key={r.name}>
                <span>{r.name}</span>
                <strong>
                  {r.correct}/{r.total}
                </strong>
              </div>
            ))}
          </details>
        ))}
        {coverage.gaps.length > 0 && (
          <div>
            <strong>Untested areas</strong>
            <ul>
              {coverage.gaps.map((g, i) => (
                <li key={i}>
                  {g.objective ||
                    g.name ||
                    "Subtopic without a mapped objective"}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="muted">
          Untested skills · {coverage.untested.join(", ")}. Multiple choice
          doesn’t test your ability to create an original response.
        </p>
      </section>
      <h3 className="font-bold text-lg">Answer review</h3>
      {review.map((q) => (
        <article className="assessment-review-card" key={q.index}>
          {q.withdrawn ? (
            <p>Question {q.index + 1} has been withdrawn.</p>
          ) : (
            <>
              <p className="review-status">
                {q.index + 1} · {q.correct ? "Correct" : "Needs revision"} ·{" "}
                {q.subtopic}
              </p>
              <h4>
                <QuestionText>{q.text}</QuestionText>
              </h4>
              {q.options.map((o, i) => (
                <div
                  key={i}
                  className={
                    "review-option " +
                    (o === q.correctAnswer
                      ? "correct"
                      : o === q.answer
                        ? "incorrect"
                        : "")
                  }
                >
                  <span>{"ABCD"[i]}.</span>
                  <span className="min-w-0">
                    <QuestionText>{o}</QuestionText>
                    {o === q.answer && (
                      <strong className="block">Your answer</strong>
                    )}
                    {o === q.correctAnswer && (
                      <strong className="block">Correct answer</strong>
                    )}
                  </span>
                </div>
              ))}
              <div className="review-explanation">
                <strong>Explanation</strong>
                <p>
                  <QuestionText>{q.explanation}</QuestionText>
                </p>
              </div>
            </>
          )}
        </article>
      ))}
      <button className="btn-secondary" onClick={home}>
        Back to topic
      </button>
    </>
  );
}
