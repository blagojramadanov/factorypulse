// State of the Socket.IO connection, as shown to the user
// paused = closed on purpose because the tab is in the background (see useLiveData)
export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'paused';

// Text and colour together, so the state does not depend on the colour alone.
// The colours are made for the dark header. Tailwind needs the full class names.
const STYLES: Record<ConnectionState, { label: string; dot: string; text: string }> = {
  connecting: { label: 'Verbinde …', dot: 'bg-on-hall-warn', text: 'text-on-hall-warn' },
  connected: { label: 'Live verbunden', dot: 'live-dot bg-on-hall-ok', text: 'text-on-hall' },
  disconnected: {
    label: 'Keine Live-Verbindung – neuer Versuch läuft',
    dot: 'bg-on-hall-bad',
    text: 'text-on-hall-bad',
  },
  paused: {
    label: 'Live-Verbindung pausiert (Tab im Hintergrund)',
    dot: 'bg-on-hall-mute',
    text: 'text-on-hall-mute',
  },
};

export function ConnectionStatus({ state }: { state: ConnectionState }) {
  const style = STYLES[state];

  return (
    // role="status": screen readers read a change of the text aloud.
    <p role="status" className={`flex items-center gap-2 text-[15px] ${style.text}`}>
      <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${style.dot}`} />
      {style.label}
    </p>
  );
}
