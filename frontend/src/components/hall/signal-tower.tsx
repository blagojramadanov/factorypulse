interface SignalTowerProps {
  x: number;
  y: number;
}

// Signal tower on a machine. The class of the machine decides which lamp is on (globals.css).
export function SignalTower({ x, y }: SignalTowerProps) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect className="paint-steel-dark" x="8" y="42" width="4" height="24" />
      <rect className="lamp-red" x="3" y="0" width="14" height="13" rx="3" />
      <rect className="lamp-yellow" x="3" y="14" width="14" height="13" rx="1" />
      <rect className="lamp-green" x="3" y="28" width="14" height="13" rx="1" />
    </g>
  );
}
