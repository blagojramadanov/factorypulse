import { SignalTower } from '../signal-tower';
import { Smoke } from '../smoke';

// Neutral cabinet for a machine without its own drawing, for example a new one in the
// database. Nothing moves, because we do not know what it does. Lamps, light, screen and smoke
// still show its state, because they only need the CSS classes from MachineDrawing.
export function UnknownMachine() {
  return (
    <>
      <path className="light-cone" d="M130 104h60l100 296H30z" />
      <SignalTower x={216} y={114} />
      <path className="paint-trim" d="M72 178h178l18 18H52z" />
      <rect className="paint-body" x="50" y="194" width="220" height="206" rx="10" />
      <rect className="paint-trim" x="50" y="350" width="220" height="50" rx="8" />
      <rect className="paint-teal" x="50" y="336" width="220" height="8" />

      {/* Closed door with a handle, screen and air slots */}
      <rect className="paint-trim" x="66" y="210" width="120" height="112" rx="6" />
      <rect className="paint-steel-dark" x="172" y="252" width="6" height="28" rx="3" />
      <rect className="paint-window" x="202" y="210" width="52" height="36" rx="4" />
      <path className="screen" d="M210 220h36v4h-36zM210 231h24v4h-24z" />
      <path d="M66 364h60M66 372h60M66 380h60" stroke="#93a7ab" strokeWidth="3" />
      <Smoke y={50} />
    </>
  );
}
