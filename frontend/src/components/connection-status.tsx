// State of the Socket.IO connection, as shown to the user
// paused = closed on purpose because the tab is in the background (see useLiveData)
export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'paused';

// Text and colour together, so the state does not depend on the colour alone.
// Tailwind needs the full class names, so they are written out here.
const STYLES: Record<ConnectionState, { label: string; dot: string; text: string }> = {
  connecting: { label: 'Verbinde …', dot: 'bg-amber-500', text: 'text-amber-800' },
  connected: { label: 'Live verbunden', dot: 'bg-green-600', text: 'text-green-800' },
  disconnected: {
    label: 'Keine Live-Verbindung – neuer Versuch läuft',
    dot: 'bg-red-600',
    text: 'text-red-800',
  },
  paused: {
    label: 'Live-Verbindung pausiert (Tab im Hintergrund)',
    dot: 'bg-slate-400',
    text: 'text-slate-600',
  },
};

export function ConnectionStatus({ state }: { state: ConnectionState }) {
  const style = STYLES[state];

  return (
    // role="status": screen readers read a change of the text aloud.
    <p role="status" className={`flex items-center gap-2 text-sm font-medium ${style.text}`}>
      <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${style.dot}`} />
      {style.label}
    </p>
  );
}
