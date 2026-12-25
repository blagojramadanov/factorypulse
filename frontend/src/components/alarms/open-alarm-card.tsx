import { useState } from 'react';
import { getAlarmHint, getEscalationLabel } from '@/lib/alarms';
import { formatTemperature, formatUpdatedAt } from '@/lib/format';
import type { Alarm } from '@/lib/types';
import { AlarmHistory } from './alarm-history';
import { EscalationSteps } from './escalation-steps';

interface OpenAlarmCardProps {
  alarm: Alarm;
  machineName: string;
  now: Date; // used to decide whether a date is shown
  onAcknowledge: (alarmId: number) => Promise<void>;
}

// One open alarm: what happened, who is responsible now, and the button to acknowledge it
export function OpenAlarmCard({ alarm, machineName, now, onAcknowledge }: OpenAlarmCardProps) {
  // Each alarm remembers its own request, so several alarms can be acknowledged independently.
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAcknowledged = alarm.acknowledgedAt !== null;
  const isCleared = alarm.clearedAt !== null;
  const hint = getAlarmHint(alarm);

  async function handleAcknowledge(): Promise<void> {
    if (isSending) return; // a second click while the first one is still on its way
    setIsSending(true);
    setError(null);
    try {
      await onAcknowledge(alarm.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unbekannter Fehler.');
    } finally {
      setIsSending(false);
    }
  }

  return (
    // The column of the button has a fixed width, so all cards line up, also without a button.
    <article className="alarm-enter grid items-center gap-x-8 gap-y-4 rounded-xl bg-soft px-6 py-5 max-[600px]:p-4.5 min-[901px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_10rem]">
      <div>
        <h3 className="font-heading text-[21px] leading-[1.1] font-semibold">{machineName}</h3>
        <p className="mt-0.5 text-[15px] text-mute">
          {formatTemperature(alarm.triggerValue)}, Grenze {formatTemperature(alarm.threshold)}. Seit{' '}
          {formatUpdatedAt(alarm.raisedAt, now)}
        </p>
        {/* Status as text and colour, so it does not depend on the colour alone */}
        <p className="text-[15px] text-mute">
          <strong className={`font-semibold ${isCleared ? 'text-ok' : 'text-bad'}`}>
            {isCleared ? 'Behoben' : 'Zu heiß'}
          </strong>
          , {isAcknowledged ? 'quittiert' : 'nicht quittiert'}
        </p>
      </div>

      <div>
        <EscalationSteps alarm={alarm} now={now} />
        <p className="mt-2 text-[15px] text-mute">{getEscalationLabel(alarm)}</p>
        {hint && <p className="mt-1 text-[15px]">{hint}</p>}
      </div>

      {!isAcknowledged && (
        // aria-disabled instead of disabled: a disabled button would lose the keyboard focus.
        <button
          type="button"
          onClick={() => void handleAcknowledge()}
          aria-disabled={isSending}
          className="h-11.5 cursor-pointer justify-self-start rounded-lg min-[901px]:justify-self-end bg-ack px-5.5 font-semibold text-on-ack active:scale-97 aria-disabled:cursor-wait aria-disabled:opacity-70"
        >
          {isSending ? 'Wird quittiert …' : 'Quittieren'}
        </button>
      )}

      {/* The last row of the card, over its full width */}
      <div className="col-span-full">
        {error && (
          <p role="alert" className="mb-1 text-[15px] text-bad">
            {error}
          </p>
        )}
        <details className="text-[15px]">
          <summary className="w-fit cursor-pointer py-1 text-mute">
            Verlauf ({alarm.events.length})
          </summary>
          <AlarmHistory events={alarm.events} now={now} />
        </details>
      </div>
    </article>
  );
}
