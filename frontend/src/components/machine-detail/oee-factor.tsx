import { formatPercent } from '@/lib/format';

interface OeeFactorProps {
  label: string;
  share: number | null; // 0.8 = 80 %, null = cannot be calculated
}

// One factor of the OEE as a bar and a number. No traffic-light colours, because it depends
// on the machine what a good value is.
export function OeeFactor({ label, share }: OeeFactorProps) {
  // The performance can be above 100 %. Then the bar is full and the number says the rest.
  const barShare = Math.min(1, share ?? 0);

  return (
    <div className="grid grid-cols-[104px_1fr_66px] items-center gap-2.5 text-[15px]">
      <dt>{label}</dt>
      <dd aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-soft">
        <span
          className="block h-full origin-left bg-curve transition-transform duration-700 ease-out"
          style={{ transform: `scaleX(${barShare})` }}
        />
      </dd>
      <dd className="text-right font-heading font-semibold tabular-nums">{formatPercent(share)}</dd>
    </div>
  );
}
