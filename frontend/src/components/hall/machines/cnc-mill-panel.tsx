import type { RefObject } from 'react';

interface CncMillPanelProps {
  screenRef: RefObject<SVGGElement | null>; // the bars, moved by CncMill
}

// Control panel of the mill: screen with bars, three buttons and the emergency stop
export function CncMillPanel({ screenRef }: CncMillPanelProps) {
  return (
    <>
      <rect className="paint-dark" x="232" y="166" width="50" height="98" rx="6" />
      <rect className="paint-window" x="237" y="172" width="40" height="38" rx="3" />
      <g ref={screenRef} className="screen">
        <rect x="241" y="198" width="6" height="8" />
        <rect x="250" y="190" width="6" height="16" />
        <rect x="259" y="194" width="6" height="12" />
        <rect x="268" y="184" width="6" height="22" />
      </g>
      <circle className="paint-steel" cx="244" cy="222" r="4" />
      <circle className="paint-steel" cx="257" cy="222" r="4" />
      <circle className="paint-steel" cx="270" cy="222" r="4" />
      <circle cx="257" cy="246" r="9" fill="#ffc83d" />
      <circle cx="257" cy="246" r="6" fill="#e03a2c" />
    </>
  );
}
