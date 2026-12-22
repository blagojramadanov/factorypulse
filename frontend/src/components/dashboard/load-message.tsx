import type { LoadState } from '../use-live-data';

interface LoadMessageProps {
  state: LoadState;
  onRetry: () => void;
}

// Shown below the headline as long as there are no machines to show.
// The headline already names the state, so this text only explains it.
export function LoadMessage({ state, onRetry }: LoadMessageProps) {
  switch (state.kind) {
    case 'loading':
      return null; // the headline "Daten werden geladen …" says it all

    case 'starting':
      return (
        // role="status": screen readers read the message aloud; no alarm tone, it is not an error.
        <p role="status" className="max-w-[70ch] rounded-xl bg-soft p-5">
          Das Backend antwortet noch nicht. In der Live-Version läuft es auf einem kostenlosen
          Server, der nach 15 Minuten ohne Besucher schläft. Das Aufwachen dauert etwa eine Minute.
          Die Daten erscheinen danach von selbst.
        </p>
      );

    case 'error':
      return (
        <div role="alert" className="max-w-[70ch] rounded-xl bg-soft p-5">
          <p className="text-bad">{state.message}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 h-11 cursor-pointer rounded-lg bg-ink px-5 font-semibold text-bg"
          >
            Erneut versuchen
          </button>
        </div>
      );

    case 'ready': // loaded, but the list is empty
      return (
        <p className="max-w-[70ch] text-mute">
          Bitte <code>backend/database/seed.sql</code> ausführen und das Backend neu starten.
        </p>
      );
  }
}
