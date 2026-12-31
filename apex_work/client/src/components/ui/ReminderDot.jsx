import React from 'react';

export function ReminderDot({ label }) {
  return label ? <span title={label} className="inline-block shrink-0 rounded-full w-2.5 h-2.5 bg-red-600 ring-2 ring-white">
    <span className="sr-only">{label}</span>
  </span> : null;
}
