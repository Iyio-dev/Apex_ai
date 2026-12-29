import {publicVisit} from '../../features/Usage';
import React from "react";
import { Download } from "lucide-react";

export function AndroidDownload({ className }) {
  return (
    <a
      onClick={()=>publicVisit(true)}
      href="https://github.com/Iyio-dev/Apex_ai/releases/latest/download/APEX-AI-Android-debug.apk"
      className={className}
      aria-label="Download Android App (APEX AI beta)"
      referrerPolicy="no-referrer"
    >
      <Download size={17} className="inline mr-2" aria-hidden="true" />
      Download Android App
    </a>
  );
}
