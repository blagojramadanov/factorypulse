// Tailwind only finds complete class names, so each line is written out here.
const LINE_STYLES = {
  average: 'border-curve',
  maximum: 'border-max',
  limit: 'border-dashed border-bad',
  ideal: 'border-dashed border-mute',
};

interface ChartLegendProps {
  entries: { line: keyof typeof LINE_STYLES; label: string }[];
}

// Explains the lines of a chart. The text has the normal text colour, the short line in
// front of it shows the colour.
export function ChartLegend({ entries }: ChartLegendProps) {
  return (
    <ul className="my-1 flex flex-wrap gap-x-4.5 gap-y-1 text-sm text-mute">
      {entries.map(({ line, label }) => (
        <li key={line} className="flex items-center gap-1.75">
          <span aria-hidden="true" className={`w-4.5 border-t-3 ${LINE_STYLES[line]}`} />
          {label}
        </li>
      ))}
    </ul>
  );
}
