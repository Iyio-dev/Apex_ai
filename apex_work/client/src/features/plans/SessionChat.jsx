import { ProfileMessage } from '../../components/ui/ProfileMessage';
import {ChatRating} from '../LearningSharing';
import { QuestionText } from '../../components/ui/QuestionText';
import React, { useState } from "react";
import { api, errorText } from "../../api";

function readTurns(key) {
  try {
    const turns = JSON.parse(sessionStorage.getItem(key));
    return Array.isArray(turns) ? turns : [];
  } catch {
    return [];
  }
}

export function SessionChat({ planId, activityId }) {
  const key = `apex:chat:${planId}:${activityId}`;
  const [feedbackId,setFeedbackId]=useState(null);
  const [turns, setTurns] = useState(() => readTurns(key));
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function save(next) {
    setTurns(next);
    setError("");
    try {
      if (next.length) sessionStorage.setItem(key, JSON.stringify(next));
      else sessionStorage.removeItem(key);
    } catch {
      setError("This browser couldn’t update the saved chat.");
    }
  }

  async function ask(event) {
    event.preventDefault();
    const question = draft.trim();
    if (busy || !question) return;
    setBusy(true);
    setError("");
    try {
      const { explanation, check, feedbackId:response } = await api("/academic/plans/chat", {
        method: "POST",
        body: { planId, activityId, question, history: turns.slice(-3) }
      });
      setFeedbackId(response);
      save([...turns, { question, explanation, check }].slice(-12));
      setDraft("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return <details className="apex-topic-card space-y-3">
    <summary className="cursor-pointer font-semibold">Ask AI about this session</summary>
    <p className="muted text-sm">An AI provider receives your question, session focus, practice summary and up to three recent exchanges. Leave out personal details.</p>
    <div role="log" aria-label="Session chat" className="space-y-3 whitespace-pre-wrap break-words">
      {turns.map(({ question, explanation, check }, i) => <div key={i} className="space-y-2">
        <p className="rounded-xl bg-blue-500/10 p-3"><strong>You</strong> · <QuestionText>{question}</QuestionText></p>
        <p><strong>APEX AI</strong> · <QuestionText>{explanation}</QuestionText></p>
        <p className="text-sm"><strong>Try it</strong> · <QuestionText>{check}</QuestionText></p>
      </div>)}
    </div>
    {!!turns.length && <ChatRating key={feedbackId} response={feedbackId}/>}
    <form onSubmit={ask} className="space-y-2">
      <textarea className="field w-full" aria-label="Session question" maxLength={400}
        placeholder={turns.length ? "Ask a follow-up…" : "What would you like explained?"}
        value={draft} onChange={e => setDraft(e.target.value)} disabled={busy}/>
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={busy || !draft.trim()}>{busy ? "Thinking…" : "Send"}</button>
        {!!turns.length && <button type="button" className="btn-secondary" disabled={busy} onClick={() => save([])}>Clear chat</button>}
      </div>
      {error && <p role="alert" className="workspace-error"><ProfileMessage message={error} /></p>}
      <p className="muted text-sm">This tab keeps the last 12 exchanges. Check important answers against your notes.</p>
    </form>
  </details>;
}
