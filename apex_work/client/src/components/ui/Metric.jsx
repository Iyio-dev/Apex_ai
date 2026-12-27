import React from 'react';

export function Metric({ label, value, Icon, detail }) {
  return (
    <div className="panel metric-card">
      <div className="flex justify-between items-center gap-3">
        <span className="muted metric-label">{label}</span>
        {Icon && <span className="metric-icon"><Icon size={18} /></span>}
      </div>
      <div className="metric-value">{value}</div>
      {detail && <p className="muted metric-detail">{detail}</p>}
    </div>
  );
}
