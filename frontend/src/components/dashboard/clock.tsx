import { useEffect, useState } from 'react';

const timeFormat = new Intl.DateTimeFormat('de-DE', { timeStyle: 'medium' }); // "14:32:05"

// Its own component, so only this text is rendered again every second, not the whole page.
export function Clock() {
  // null at first: the server does not know the time of the visitor. If it rendered its own
  // time, the HTML would not match the browser and React would report an error.
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = setInterval(update, 1_000);
    return () => clearInterval(timer);
  }, []);

  return (
    // min-w: keeps the space free, so nothing moves when the time appears
    <p className="min-h-4 min-w-14.5 font-heading text-[15px] leading-[1.1] font-semibold tabular-nums">
      {now && timeFormat.format(now)}
    </p>
  );
}
