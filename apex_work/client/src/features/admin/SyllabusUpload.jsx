import React, { useState } from "react";
import { api, ApiError, errorText } from "../../api";
import { Alert, Button, Field, Input } from "./adminUI";

export function SyllabusUpload({ onImported }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(event) {
    event.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      if (file.size > 1_000_000) throw new ApiError("Choose a JSON archive under 1 MB.");
      let records;
      try {
        records = JSON.parse(await file.text());
      } catch {
        throw new ApiError("This file could not be read as JSON.");
      }
      const result = await api("/academic/admin/syllabuses/import", { method: "POST", body: records });
      onImported(result);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={upload} className="mb-5 space-y-3 rounded-xl border border-slate-200 p-4">
    <h3 className="font-semibold">Import JAMB / WAEC syllabus</h3>
    <p className="muted text-sm">Upload a reviewed syllabus file. Students can then select these subjects in their profiles.</p>
    <Alert error={error}/>
    <div className="flex flex-wrap items-end gap-3">
      <Field label="Syllabus JSON file">
        <Input type="file" accept=".json,application/json" required disabled={busy}
          onChange={event=>setFile(event.target.files[0] ?? null)}/>
      </Field>
      <Button disabled={!file || busy}>{busy ? "Importing…" : "Import syllabus"}</Button>
    </div>
  </form>;
}
