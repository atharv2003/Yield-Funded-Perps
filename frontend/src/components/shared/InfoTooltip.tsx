"use client";

import { ReactNode, useState } from "react";

type Props = {
  label?: ReactNode;
  lines: ReactNode[];
  width?: number;
};

export function InfoTooltip({ label = "?", lines, width = 260 }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <span className="info-tooltip" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <span className="info-trigger">{label}</span>
      {open && (
        <span className="info-panel" style={{ width }}>
          {lines.map((line, idx) => (
            <div key={idx} className="info-line">
              {line}
            </div>
          ))}
        </span>
      )}
    </span>
  );
}
