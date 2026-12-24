# FactoryPulse redesign: instructions for Claude in VS Code

You are redesigning the FactoryPulse frontend. The finished look already exists as a working
prototype: `docs/design/factorypulse-redesign.html`.

Read before you write any code:

1. `docs/design/factorypulse-redesign.html` (source of truth for layout, colours, type, SVG, motion)
2. `AGENTS.md` and `frontend/AGENTS.md`
3. `docs/COMPONENTS.md`, `docs/DESIGN.md`, `docs/TYPES.md`

If this file and the prototype disagree, ask me. If this file and an AGENTS.md rule disagree,
the AGENTS.md rule wins.

## 1. Rules

- Work on a new branch `feat/redesign`. Never commit to `main`. Ask before pushing, deploying,
  deleting or moving files.
- Frontend only. Do not change the backend, simulator, database, API or Socket.IO events.
- No new dependencies. Load the fonts with `next/font/google`. Keep Recharts.
- Use the real data from the existing hooks (`useLiveData`, `useOee`, `usePeriodicLoad`).
- Do **not** port these parts of the prototype: the simulation in its `<script>`, the hand-made
  charts, and the row of demo buttons at the bottom.
- The frontend never calculates OEE or alarms itself. It only shows what the backend sends.
- One component per file, at most about 150 lines, named `…Props` interfaces, no `any`.
- Simple, readable code with short comments that explain why. I must be able to explain every
  file in a job interview.
- UI texts are German. Code and comments are English.

## 2. Page layout, top to bottom

1. **Header** on the dark hall colour: logo, connection status, clock.
2. **Headline from live data**: "Alle fünf Maschinen laufen", "4 von 5 Maschinen laufen",
   "1 von 5 Maschinen läuft", "Die Linie steht". Beside it: parts per minute (sum of
   `live.speed`) and the number of open alarms. Use the real machine count, not a fixed 5.
3. **Production hall**: one SVG, full width, `viewBox="0 40 1600 470"`, each machine 320 wide.
   Below it one plate per machine: name, status, temperature, bar up to the limit.
   Both scroll sideways together below 1080 px.
4. **Selected machine**: close-up on the left with temperature, speed and OEE. Temperature and
   speed charts on the right. Period switch 1 h / 8 h / 24 h.
5. **Open alarms** with the three escalation levels and "Quittieren".
6. **Closed alarms** as a table.

Clicking a machine or its plate selects it. This replaces the dropdown in `machine-charts.tsx`.
The first machine is selected at the start.

## 3. Design tokens

Define these as CSS variables in `globals.css` and expose them to Tailwind with `@theme inline`.
Dark mode follows `prefers-color-scheme`. There is no theme switch.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `bg` | `#ffffff` | `#0d2b33` | Page |
| `ink` | `#0f2f38` | `#eaf2f2` | Text, selected button |
| `mute` | `#4d676e` | `#a5bdc2` | Secondary text |
| `line` | `#d5dfe0` | `#285059` | Lines and borders |
| `soft` | `#eef3f2` | `#143a44` | Alarm card, bar background |
| `hall` | `#11414d` | `#08222a` | Header and hall wall |
| `floor` | `#0c323c` | `#061a20` | Hall floor and plates |
| `ok` | `#157a4a` | `#58d295` | "Behoben" |
| `warn` | `#8a5a00` | `#ffc83d` | Notices, "Backend startet …" |
| `bad` | `#c22222` | `#ff8578` | Alarm limit, "Zu heiß" |
| `curve` | `#0b7a86` | `#54cbd4` | Average line, OEE bars |
| `max` | `#c4560a` | `#ff9a55` | Maximum line |

- Headings and numbers: Barlow Semi Condensed 600, with `tabular-nums`. Text: Barlow 400/500/600.
- Sizes: headline 32 to 50 px, section titles 32 px, OEE 54 px, body 16 px, nothing below 13 px.
- Red only for problems. No traffic-light colours for OEE.

## 4. Machines

| ID | Component | What moves |
|---|---|---|
| `M-01` | `CncMill` | Spindle, tool, table, coolant, chips, pocket in the workpiece |
| `M-02` | `Lathe` | Chuck jaws, tool along the part, part gets thinner, chips |
| `M-03` | `InjectionMolder` | Mould opens and closes, heater bands glow, granulate, part drops |
| `M-04` | `AssemblyRobot` | Arm picks the orange cap and sets it on the housing |
| `M-05` | `Packager` | Box moves in, flaps close, press comes down, box moves out |

Copy the SVG shapes from the prototype and convert them to JSX. Unknown IDs get a simple neutral
machine, so the page never breaks.

### How data controls the picture

| Data | Picture |
|---|---|
| `running` | Moves at `live.speed / idealRatePerMin`, green lamp |
| `idle` | Eases to a stop, yellow lamp, dim light |
| `error` | Eases to a stop, red lamp, red light blinks |
| Alarm not cleared (`getHotMachineIds`) | Red lamp and smoke, also while it is running |
| `live === null` or connection lost | Stands still, no lamp, "Keine Daten" when `live` is null |

### Animation

- One hook, `useMachineAnimation`, with **one** `requestAnimationFrame` loop for the whole hall.
- The loop writes to SVG refs. It must not call `setState`, or React would render 60 times
  per second.
- Each machine has a progress value from 0 to 1 and an eased speed. New live data only changes
  the target speed.
- Stop the loop when neither the hall nor the close-up is visible and when the tab is hidden.
- With `prefers-reduced-motion: reduce`, draw one still pose.
- Clean up the loop, observers and listeners when the component unmounts.
- The close-up shows the same drawing through SVG `<use>`, so nothing is drawn twice in code.

## 5. Files

```text
frontend/src/
├── components/
│   ├── hall/          FactoryHall, ConveyorBelt, SignalTower, MachinePlate, MachineDrawing
│   │   └── machines/  CncMill, Lathe, InjectionMolder, AssemblyRobot, Packager, UnknownMachine
│   └── machine-detail/ MachineDetail, MachineCloseUp, OeeSection
├── hooks/             useMachineAnimation
└── lib/               hall.ts (headline, speed share, machine state), robot-arm.ts (joint angles)
```

`MachineDrawing` chooses the right drawing for a machine ID. `hall.ts` and `robot-arm.ts` contain
only pure functions and get Vitest tests. Put the alarm and chart components where
`docs/COMPONENTS.md` plans them. Do not do the rest of the planned refactoring in this task.

## 6. Must still work

- "Daten werden geladen …", "Backend startet …", the error box with "Erneut versuchen",
  no machines, reconnecting, and the paused connection in a background tab.
- OEE loading, failed, and "Keine Daten im Zeitraum". Show "Datenbasis".
- Alarm history, the hint text, "Wird quittiert …" and the error after a failed acknowledge.
- Gaps in the charts when minutes are missing, and the table with all values.
- Time of the last update of the selected machine.
- Status always as text **and** colour. Visible focus. Everything usable with the keyboard.

## 7. Steps

Status (2026-12-24): steps 1 to 4 are done, steps 5 to 7 are open.

Do one step, then **stop and wait for my OK**.

1. Read everything and write a short plan. List anything unclear. Update `docs/DESIGN.md` and
   `docs/COMPONENTS.md` (the old rules "kein Dark Mode" and the old colours no longer apply).
2. Tokens, fonts, header, headline and machine plates.
3. The hall with the CNC mill only, driven by live data, including the animation hook.
4. Lathe, injection moulder, robot, packager and conveyor belt.
5. Selected machine: close-up, OEE and charts.
6. Alarms, mobile, dark mode and reduced motion.
7. Compare with the prototype at 1440, 768 and 390 px width, fix the differences, update the README.

After every step:

- run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` in `frontend/`,
- make one small commit, for example `feat(frontend): add animated cnc mill`,
- tell me in simple words what you built, which files are new, and what I should check in the browser.

## 8. Done when

- The page matches the prototype and shows only real data.
- Stopping the simulator or backend never breaks the page.
- No console errors, no sideways scrolling of the page at 390 px, all checks pass.
