# FactoryPulse – Audit (Phase 1)

Datum: 2026-12-20 · Branch: `refactor-types-components` · Ausgangs-Commit: `c86eb35`

## Ausgangslage (vor jeder Änderung)

| Teilprojekt | Typecheck | Lint | Tests |
|---|---|---|---|
| `frontend/` | ok | ok | 75 bestanden |
| `backend/` | ok | ok | 127 bestanden |
| `simulator/` | ok | – (kein Lint-Skript) | – (keine Tests) |

Der Code ist in gutem Zustand: kommentiert, die Logik getestet, Geheimnisse sauber getrennt. Die
meisten Punkte betreffen die **Struktur** (wo Typen und Hooks liegen, zu große Dateien, doppelte
Oberfläche) und **Grenzen des Hostings**, nicht kaputtes Verhalten. Jeder Punkt hat eine ID
(z. B. `C1`), damit spätere Phasen darauf verweisen können.

---

## Kritisch

- [x] **C1 – Die neue `CLAUDE.md` hätte die Projektübergabe gelöscht.**
  Die alte `CLAUDE.md` (ca. 400 Zeilen) war von Git ignoriert und hatte keine Sicherung.
  → Erledigt in Phase 2: Inhalt nach [HANDOVER.md](HANDOVER.md) verschoben, private Teile in die
  ignorierte `CLAUDE.local.md`, neue `CLAUDE.md` wird committet.
- [ ] **C2 – Die Datenbank läuft bei Supabase Free (500 MB) voll.**
  `machine_metrics` bekommt 7 200 Zeilen pro Tag und wird nie aufgeräumt. Grobe Schätzung mit
  Indizes: ca. 200 Byte pro Zeile ≈ 1,5 MB pro Tag ≈ 500 MB in etwa 10–12 Monaten. Auch
  `alarm_events` wächst nur (gemessen am 2026-12-28: etwa 600 Zeilen pro Tag, solange niemand quittiert). Supabase schaltet die Datenbank dann auf „nur lesen“, das Speichern
  der Minuten schlägt fehl.
  → Phase 3: Vorschlag für Aufbewahrungsdauer und Vorgehen, **erst nach OK umsetzen**.

## Wichtig

### Logik

- [x] **I1 – Alarme werden nach einem Fehler nicht neu geladen, solange die Verbindung steht.**
  `use-live-data.ts`: Schlägt `GET /api/alarms` fehl, aber Socket.IO bleibt verbunden, wird erst
  beim nächsten Neuverbinden neu geladen, was vielleicht nie passiert. Alarme von vorher und die
  roten Kartenränder fehlen dann. → Erledigt: Nach 5 Sekunden werden nur die Alarme erneut
  geladen (`lib/retry-timer.ts`), nicht bei pausiertem Tab.
- [ ] **I2 – Ungültiges JSON ergibt eine englische Fehlermeldung.**
  `api.ts` → `response.json()` kann einen `SyntaxError` werfen. Er wird nicht in `ApiError`
  verpackt: Das Dashboard zeigt dann eine englische technische Meldung und wartet nicht auf ein
  startendes Backend. Selten, aber kleine Änderung.

### TypeScript-Typen

**Kein `any` im Quellcode.** Die einzigen `as unknown as` sind Mocks in Backend-Tests, das ist für
Tests üblich. Die Probleme: Wo liegen die Typen, und manche sind doppelt.

- [ ] **I3 – Frontend-Typen liegen an 7 Stellen:** `lib/types.ts`,
  `load-state.ts` (`LoadState`, `LoadResult`, `ConnectionState`), `period-select.tsx`
  (`PeriodMinutes`), `use-live-data.ts` (`AlarmsState`), `use-oee.ts` (`OeeResult`),
  `use-periodic-load.ts` (`PeriodicResult`), `chart-data.ts` (`ChartPoint`, `TimeRange`).
  → Nach `frontend/src/types/` (siehe [TYPES.md](TYPES.md)).
- [ ] **I4 – Backend-Antworttypen liegen in Services und Controllern:** `AlarmWithCounts`,
  `LiveState`/`MachineUpdate`, `MetricPoint`, `MachineOee`, `MachineWithState`.
  → Nach `backend/src/types/`. Entities und DTOs bleiben in ihrem Modul.
- [ ] **I5 – Ein Name, zwei Bedeutungen:** `OeeResult` ist im Backend das Ergebnis der Formel, im
  Frontend der Zustand des Hooks. → Backend `OeeFactors`, Frontend `OeeState`.
- [x] **I6 – `LoadResult` wiederholt drei Teile von `LoadState`.**
  → `type LoadResult = Exclude<LoadState, { kind: 'loading' }>`.
- [ ] **I7 – Ohne Rückgabetyp:** `useLiveData()`, `useMetrics()`, `HealthController.check()`.
- [ ] **I8 – Ungeprüfte Typangaben an den Grenzen:** `response.json() as T` (Frontend) und
  `getRawMany<TotalsRow>()` (Backend) vertrauen den Daten. Hier vertretbar (eigenes Backend),
  aber erklärbar machen. → Kommentar + Abschnitt in TYPES.md.
- [ ] **I9 – Socket.IO-Events im Backend nicht typisiert** (das Frontend typisiert sie schon).
  → `Server<ServerToClientEvents>`.

### Struktur

- [ ] **I10 – Hooks liegen in `components/`.** → `frontend/src/hooks/`.
- [x] **I11 – `CLAUDE.md` war veraltet** (Deployment als offen markiert). → Mit C1 erledigt.

### Zu große Komponenten / mehr als eine Aufgabe

Stand 2026-12-25: `machine-charts.tsx`, `alarm-list.tsx` und `machine-card.tsx` gibt es seit dem
Redesign nicht mehr, `dashboard.tsx` ist aufgeteilt (siehe [COMPONENTS.md](COMPONENTS.md)). Offen
ist nur `use-live-data.ts`.

| Datei | Zeilen | Macht heute | Vorschlag |
|---|---|---|---|
| `machine-charts.tsx` | 313 | Daten-Hook + Auswahl + 2 Diagramme + Tabelle | `useMetrics` → hooks; `MachineSelect`, `TemperatureChart`, `SpeedChart`, `MetricsTable` |
| `use-live-data.ts` | 233 | REST, Aufwach-Wiederholung, Socket, Pause im Hintergrund, Alarme | Reine Teile (`loadMachines`, `withLoadResult`) nach `lib/` mit Tests. Vorsichtig: heikelste Datei, Verhalten bleibt gleich |
| `alarm-list.tsx` | 220 | offene Liste + Alarmkarte + geschlossene Liste + Verlauf | `OpenAlarms`, `OpenAlarmCard`, `ClosedAlarms`, `AlarmHistory` |
| `dashboard.tsx` | 132 | Layout + Fehler-/Start-/Lade-/Leer-Ansicht | `MessageBox`, `Notice`, `DashboardHeader`, `MachineGrid` |
| `machine-card.tsx` | 137 | Karte + OEE-Teil | `OeeSection` eigene Datei, `ValueRow`, `StatusBadge` |

### Doppelte Oberfläche → Komponenten

- [x] **I12 – Badge**, 3×. → Entfällt: Das neue Design hat keine Badges, sondern `StatusDot` mit Text.
- [x] **I13 – Kartenrahmen**, 4×. → Entfällt mit den alten Karten.
- [x] **I14 – Zeile Bezeichnung/Wert**, 7×. → Entfällt mit den Maschinenkarten.
- [ ] **I15 – Hinweise**, ca. 8×. → `Notice` (einzeilig) und `MessageBox` (Kasten).
- [x] **I16 – Roter Button**, 2×. → Entfällt: Rot ist nur noch „Quittieren“.
- [x] **I17 – Diagramm-Einstellungen** (Y-Achse, Linie, Referenzlinie) doppelt. → `chart-style.ts`.

## Nice-to-have

### Design

- [x] **N1 – Zwei Grautöne für Nebentext ohne Regel** (`slate-500`/`slate-600`). → Regel in DESIGN.md.
- [x] **N2 – Überschriften:** Maschinennamen sind `h2` wie die Abschnitte, das Kartenraster hat
  keinen Titel. → Abschnitt „Maschinen“ (`h2`), Kartennamen `h3`.
- [x] **N3 – Keine feste Größe für Abschnittstitel.** → Typografie in DESIGN.md.
- [x] **N4 – Diagrammfarben als Hex, sonst Tailwind-Namen.** In Ordnung, aber in DESIGN.md auflisten.
- [x] **N5 – Kein eigener sichtbarer Fokus-Stil** für Buttons und Auswahl. → `focus-visible`.

### Typen (klein)

- [ ] **N6 – `escalationLevel: number`** könnte `1 | 2 | 3` sein. Bewusst nicht umgesetzt:
  `escalationLevel++` in den Regeln bräuchte dann Umwandlungen, das wäre schwerer zu lesen.
- [ ] **N7 – `MachineStatus` gibt es 3× (Simulator, Backend, Frontend).** Bewusst, kein
  gemeinsames Paket. → In TYPES.md aufgelistet.
- [ ] **N8 – `OeeController.findOne` gibt `MachineOee | undefined` zurück,** obwohl es immer ein
  Ergebnis gibt.

### Werkzeuge

- [ ] **N9 – oxlint-Regel `typescript/no-explicit-any` einschalten.**
- [ ] **N10 – Simulator:** kein Lint-Skript, andere Versionen (TypeScript `7.0.2` fest statt
  `^6.0.3`, `@types/node` fest).
- [x] **N11 – Keine CI.** → Erledigt am 2026-12-28 (`.github/workflows/ci.yml`, Dependabot). Ursprünglich: Phase 3: GitHub Actions mit Typecheck, Lint und Tests für alle
  Teilprojekte bei Push und Pull Request.
- [x] **N12 – Übrig gebliebener Vorlagen-Kommentar** in `frontend/next.config.ts`.

### Sicherheit (keine Probleme gefunden, nur Extras)

- Geheimnis-Suche über die **ganze Git-Historie (18 Commits)**: keine Datenbank-URLs, API-Keys,
  Tokens oder privaten Schlüssel. Nur die noreply-Adresse von GitHub. Die lokalen `.env`-Dateien
  sind von Git ignoriert und wurden **nicht** geöffnet.
- `.gitignore` ignoriert `.env` und `.env.*`, behält `.env.example`. Jedes Teilprojekt hat seine
  eigene `.env.example` mit Platzhaltern (bleibt so, keine Kopie im Hauptordner).
- [x] **N13 – Kein Rate-Limit** für Quittieren und Telemetrie. Bekannte Grenze (keine Anmeldung);
  `@nestjs/throttler` wäre eine neue Abhängigkeit. → Erledigt am 2026-12-28, siehe [SECURITY.md](../SECURITY.md).
- [x] **N14 – Keine Sicherheits-Header** (Backend `helmet`, Frontend CSP). Für eine Demo optional.
  → Erledigt am 2026-12-28.
- [ ] **N15 – `/api/health` fragt bei jedem Aufruf die Datenbank ab** und ist öffentlich. Für
  UptimeRobot (alle 5 min) unkritisch.

### Risiken beim Deployment

- [ ] **N16 – Vercel-Vorschauen dieses Branches bekommen keine Daten:** Ihre Adresse ist nicht
  `FRONTEND_URL`, CORS und Herkunftsprüfung blockieren sie. Erwartet; echter Test erst nach dem
  Merge in `main` (Phase 6).
- [ ] **N17 – Der Render-Health-Check nutzt `/api/health`, das die Datenbank braucht.** Ist
  Supabase langsam, kann Render ein neues Deployment als fehlgeschlagen werten.
- [ ] **N18 – Render: 5 GB ausgehend pro Monat.** Durch die Pause im Hintergrund-Tab schon
  verringert. Viele gleichzeitige Besucher bleiben das größte Risiko.
- [ ] **N19 – Render baut nur `backend/`.** Der Simulator läuft, weil er keine
  Laufzeit-Abhängigkeiten hat. Bekommt er welche, muss der Build-Befehl auch `simulator/` installieren.

---

## Entscheidungen (Antworten von Blagoj, 2026-12-20)

1. Inhalt der alten `CLAUDE.md` nach `docs/HANDOVER.md`, private Teile vorher markieren. Neue
   `CLAUDE.md` wird committet, `CLAUDE.local.md` ist ignoriert.
2. `docs/*.md` auf Deutsch; `AGENTS.md`, `CLAUDE.md` und Code-Kommentare auf Englisch.
3. Die drei `.env.example` der Teilprojekte bleiben, keine Kopie im Hauptordner.
4. `frontend/src/types/` und `backend/src/types/` für API-Antworttypen; Entities und DTOs bleiben.
   Der Namenskonflikt `OeeResult` wird aufgelöst.
5. C2 und CI werden in Phase 3 gebaut; für C2 zuerst Vorschlag, dann OK abwarten.
6. Verschachtelte Agent-Dateien: `AGENTS.md` im Hauptordner (nur repo-weite Regeln) und je eine
   in `frontend/`, `backend/`, `simulator/`; daneben jeweils `CLAUDE.md` mit `@AGENTS.md`.
