interface SmokeProps {
  x?: number; // moves the smoke to the top of the machine, because they differ in height
  y?: number;
}

// Smoke above a machine that is too hot. CSS shows and moves it (globals.css),
// because it does not depend on the speed of the machine.
export function Smoke({ x = 0, y = 0 }: SmokeProps) {
  return (
    <g className="smoke" transform={`translate(${x} ${y})`}>
      <circle className="smoke-puff" cx="120" cy="120" r="12" />
      <circle className="smoke-puff" cx="160" cy="116" r="14" style={{ animationDelay: '.8s' }} />
      <circle className="smoke-puff" cx="195" cy="122" r="11" style={{ animationDelay: '1.6s' }} />
    </g>
  );
}
