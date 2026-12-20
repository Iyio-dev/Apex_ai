import { BrainCircuit } from "lucide-react";

export function BrandMark({ size = 36 }) {
  return (
    <span className="apex-mark" style={{ width: size, height: size }} aria-hidden="true">
      <BrainCircuit size="65%" />
      {new Date().getMonth() === 11 && (
        <svg className="apex-hat" viewBox="0 0 36 26" fill="none">
          <path d="M6 18C9 11 12 2 19 2Q25 1 32 13L22 9L27 20Z" fill="#dc203c"/>
          <path d="M7 18Q14 2 19 3Q15 6 14 18" fill="#ff5360"/>
          <circle cx="31" cy="13" r="4" fill="white"/>
          <rect x="3" y="16" width="27" height="8" rx="4" fill="white"/>
          <path d="M6 22H27" stroke="#dbeafe" strokeWidth="2" strokeLinecap="round"/>
        </svg>
      )}
    </span>
  );
}
