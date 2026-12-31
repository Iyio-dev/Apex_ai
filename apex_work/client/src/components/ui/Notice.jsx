import React, { useEffect } from "react";
import { toast } from "./ToastHost";
import { mentionsProfile, ProfileMessage } from "./ProfileMessage";

export function Notice({ error, success }) {
  useEffect(() => { if (error && !mentionsProfile(error)) toast(error, "error"); }, [error]);
  useEffect(() => { if (success) toast(success, "success"); }, [success]);
  return mentionsProfile(error) ? (
    <div role="alert" className="workspace-error mb-4"><ProfileMessage message={error} /></div>
  ) : null;
}
