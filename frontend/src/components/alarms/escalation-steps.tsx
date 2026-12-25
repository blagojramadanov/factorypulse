import { ESCALATION_ROLES, getEscalationProgress } from '@/lib/alarms';
import type { Alarm } from '@/lib/types';

interface EscalationStepsProps {
  alarm: Alarm;
  now: Date;
}

// The three escalation levels. Reached levels are red, and the next bar fills up until the
// alarm goes to this level. The text below the bars says the same (see OpenAlarmCard).
export function EscalationSteps({ alarm, now }: EscalationStepsProps) {
  const progress = getEscalationProgress(alarm, now);

  return (
    <ol
      aria-label={`Eskalation, Stufe ${alarm.escalationLevel} von ${ESCALATION_ROLES.length}`}
      className="grid grid-cols-3 gap-1.5 text-sm max-[600px]:grid-cols-1"
    >
      {ESCALATION_ROLES.map((role, index) => {
        const isReached = index < alarm.escalationLevel;
        const isNext = index === alarm.escalationLevel;
        return (
          <li key={role} className={isReached ? 'font-medium' : 'text-mute'}>
            <span
              aria-hidden="true"
              className={`mb-1.5 block h-2 overflow-hidden rounded-full ${isReached ? 'bg-bad' : 'bg-line'}`}
            >
              {isNext && (
                <span
                  className="block h-full origin-left bg-bad opacity-45 transition-transform duration-900 ease-linear"
                  style={{ transform: `scaleX(${progress})` }}
                />
              )}
            </span>
            {role}
          </li>
        );
      })}
    </ol>
  );
}
