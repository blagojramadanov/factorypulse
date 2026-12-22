import { MACHINE_WIDTH } from '@/lib/hall';

const TRUSS_STEP = 40; // width of one triangle in the roof beam

interface HallBackgroundProps {
  machineCount: number;
}

// Roof beam, one ceiling lamp per machine, and the floor with its yellow safety line
export function HallBackground({ machineCount }: HallBackgroundProps) {
  const width = machineCount * MACHINE_WIDTH;
  const triangles = Array.from(
    { length: width / TRUSS_STEP },
    (_, index) => `M${index * TRUSS_STEP} 96l20-24 20 24`,
  ).join('');

  return (
    <g>
      <path d={`M0 72h${width}M0 96h${width}`} stroke="#2b6270" strokeWidth="5" />
      <path d={triangles} stroke="#2b6270" strokeWidth="3" fill="none" />
      {Array.from({ length: machineCount }, (_, index) => (
        <g key={index} transform={`translate(${index * MACHINE_WIDTH})`}>
          <path d="M160 96v-24" stroke="#2b6270" strokeWidth="4" />
          <rect x="124" y="94" width="72" height="11" rx="4" fill="#d9f3f0" />
        </g>
      ))}
      <rect className="fill-floor" y="400" width={width} height="110" />
      <path
        d={`M0 409h${width}`}
        stroke="#ffc83d"
        strokeWidth="4"
        strokeDasharray="34 16"
        opacity="0.75"
      />
    </g>
  );
}
