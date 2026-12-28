# Übergabe – FactoryPulse

Entstehungsgeschichte und alle Designentscheidungen, Step für Step (bis 2026-12-20 war das die
lokale `CLAUDE.md`). Kurzfassungen stehen in [PROJECT.md](PROJECT.md),
[ARCHITECTURE.md](ARCHITECTURE.md) und [DECISIONS.md](DECISIONS.md). Regeln für die Arbeit am Code
stehen jetzt in [AGENTS.md](../AGENTS.md).

## 1. Was ist FactoryPulse und für wen?

FactoryPulse ist ein kleines Dashboard zur Produktionsüberwachung, inspiriert von Industrie 4.0.
Fünf simulierte Maschinen senden jede Sekunde Daten (Temperatur, Geschwindigkeit, Status, Teile,
Ausschuss). Das Backend verdichtet sie zu Minutenwerten, erkennt Temperaturalarme, berechnet die OEE
und schickt Live-Daten an ein Dashboard.

**Zweck:** Lern- und Bewerbungsprojekt von Blagoj für eine **Ausbildung als Fachinformatiker für
Anwendungsentwicklung (FIAE)**. Es soll zeigen, dass er Frontend, Backend und Datenbank sauber verbindet und seine
Entscheidungen erklären kann. Verständlicher, gut kommentierter Code ist wichtiger als viele Features.

Bewusste Grenzen: keine echten Maschinen (in echt OPC UA oder MQTT), keine Benutzeranmeldung,
Eskalationen nur in der App (keine E-Mail/SMS).

## 2. Stack und Ordnerstruktur

Monorepo, jedes Teilprojekt mit eigener `package.json`, Node.js ≥ 26, TypeScript, ES-Module.

```text
Simulator ──HTTP POST (x-api-key)──► NestJS-Backend ──Socket.IO──► Next.js-Dashboard
                                          │
                                          └──► PostgreSQL (Supabase, Session Pooler, SSL)
```

```text
factorypulse/
├── README.md                 Projektbeschreibung und Installation (Deutsch)
├── CLAUDE.md                 diese Datei
├── simulator/                Node.js + TypeScript (läuft direkt mit node, kein Build)
│   └── src/
│       ├── config.ts         5 Maschinen (muss zu seed.sql passen), .env lesen
│       ├── machine.ts        Phasen running/idle/error/overheating, Temperaturmodell
│       └── index.ts          Takt 1 s, sendet an /api/telemetry, --dry-run
├── backend/                  NestJS, TypeORM, @nestjs/schedule, class-validator, Vitest, oxlint
│   ├── certs/supabase-ca.crt öffentliches CA-Zertifikat (darf in Git)
│   ├── database/
│   │   ├── schema.sql        Tabellen machines, machine_metrics, alarms, alarm_events
│   │   ├── seed.sql          die 5 Maschinen
│   │   └── migrations/       001 summary_id, 002 Indizes für die Alarmliste
│   ├── src/
│   │   ├── main.ts           Prefix /api, ValidationPipe, CORS, Socket.IO-Adapter, Shutdown-Hooks
│   │   ├── app.module.ts
│   │   ├── alarms/           alarm-rules.ts (alle Regeln), Service (Transaktionen), REST, Entities
│   │   ├── config/           env.ts (prüft .env beim Start), database.ts (SSL, Pool), Origin-Regel/-Guard
│   │   ├── health/           GET /api/health
│   │   ├── live/             letzter Zustand, Socket.IO-Events, Origin-Prüfung
│   │   ├── machines/         Maschinen beim Start laden, GET-Endpunkte, Verlauf für Diagramme
│   │   ├── oee/              calculate-oee.ts (reine Formel), Service (SQL-Summen), REST
│   │   └── telemetry/        POST /api/telemetry, API-Key-Guard, DTOs, Minutenwerte
│   └── test/                 Vitest (env, metrics, live, machines, alarms, oee)
└── frontend/                 Next.js 16 (App Router), React 19, Tailwind 4, Vitest, oxlint
    ├── .env.example          NEXT_PUBLIC_BACKEND_URL (öffentlich, nie Geheimnisse)
    ├── src/app/              layout.tsx (lang="de"), page.tsx (Server-Komponente, nur Rahmen)
    ├── src/components/       dashboard.tsx ('use client', nur Layout), use-live-data.ts
    │                         (REST + Socket.IO), use-oee.ts, use-periodic-load.ts, Ordner
    │                         dashboard/, hall/, machine-detail/, charts/, alarms/
    ├── src/hooks/            Animation der Halle, Prüfung auf aktuelle Daten
    ├── src/lib/              types.ts (Kopie der Backend-Typen), api.ts, config.ts, format.ts,
    │                         live.ts (Live-Daten zusammenführen), socket.ts, chart-data.ts,
    │                         alarms.ts (Alarmlisten-Regeln, Texte)
    └── test/                 Vitest (format, api, live, chart-data, alarms), nur Logik
```

Ports: Backend 3001, Frontend 3000.

## 3. Designentscheidungen bisher

### Minutenwerte statt Sekundenwerte

- Der Simulator sendet jede Sekunde, gespeichert wird aber **ein Datensatz pro Maschine und Minute**
  (`machine_metrics`): Durchschnitt/Max-Temperatur, Durchschnittsgeschwindigkeit, Sekunden pro Status,
  Teile, Ausschuss. 5 Maschinen × 86 400 s/Tag wären 432 000 Zeilen pro Tag, so sind es 7 200.
- `MinuteSummary` speichert nur laufende Summen, nicht jeden Messwert. Eine Messung = eine Sekunde.
- Zeitstempel kommt vom **Server** (`new Date()` beim Empfang), nicht vom Simulator. Falsche Uhren
  beim Sender spielen dann keine Rolle.
- Alle 5 s (`@Interval`) werden abgeschlossene Minuten gespeichert, auch wenn der Simulator stoppt.
  Beim normalen Herunterfahren wird die laufende Minute noch abgeschlossen und gespeichert.
- Neustart mitten in der Minute → evtl. zwei Zeilen für dieselbe Minute. Gewollt: jede deckt andere
  Sekunden ab, beide zählen für die OEE.
- Bei DB-Ausfall bleiben Werte im Speicher, maximal 300 (5 Maschinen × 60 min), älteste fliegt raus.
- Der Simulator schickt fehlgeschlagene Requests **nicht** erneut: nach einem Timeout weiß er nicht,
  ob das Backend sie schon gezählt hat → sonst doppelte Teile.

### summary_id / Idempotenz

- Jede fertige Minute bekommt beim Abschließen eine `summary_id` (UUID), Spalte `UNIQUE`.
- Speichern mit `INSERT … ON CONFLICT DO NOTHING` (`orIgnore()`). Wenn ein Insert in der DB ankam,
  aber die Antwort verloren ging, erzeugt der Wiederholungsversuch keine Dublette.
  Idempotent = mehrfach ausführen hat dieselbe Wirkung wie einmal.
- Nur ein Speichervorgang gleichzeitig (`runningSave`).

### Eskalation in der Datenbank

- Alarmzustand steht in `alarms`: `escalation_level` (1–3), `next_escalation_at`.
  Eskalation alle **2 Minuten**, solange nicht quittiert, bis Stufe 3.
- Weil der nächste Zeitpunkt in der DB steht und nicht nur in einem Timer im Speicher, überlebt die
  Eskalation einen Neustart des Backends. Ein regelmäßiger Job prüft `next_escalation_at <= now()`
  (Index `idx_alarms_escalation`). `NULL` = keine weitere Eskalation.
- Jede Änderung wird in `alarm_events` protokolliert (RAISED, ESCALATED, ACKNOWLEDGED, CLEARED,
  REACTIVATED) = Audit-Trail.

### Quittiert vs. behoben

- **Quittiert** (`acknowledged_at`) = ein Mensch hat den Alarm gesehen → Eskalation stoppt.
- **Behoben** (`cleared_at`) = die Maschine ist wirklich wieder unter der Grenze.
- Ein Alarm ist erst **geschlossen, wenn beides** gesetzt ist. Quittieren allein macht die Maschine
  nicht kalt, Abkühlen allein heißt nicht, dass jemand es bemerkt hat.
- Unique-Index `uq_open_alarm`: höchstens **ein offener Alarm pro Maschine und Typ**. Wird eine
  behobene, aber noch offene Maschine wieder zu heiß, wird der bestehende Alarm reaktiviert
  (REACTIVATED) statt ein neuer angelegt.

### Hysterese

- Alarm auslösen, wenn die Temperatur die Grenze (`machines.max_temperature`) überschreitet.
- Als behoben gilt er erst, wenn sie **deutlich darunter** liegt (Grenze minus Abstand), nicht schon
  bei Grenze − 0,1 °C. Sonst würde ein Wert, der um die Grenze rauscht (Sensorrauschen ±0,3 °C),
  den Alarm ständig an- und ausschalten („Flattern“).
- Abstand: **5 °C** (`CLEAR_DISTANCE`). Deutlich größer als das Rauschen, und alle normalen
  Temperaturen liegen mindestens 10 °C unter diesem Wert, sodass jede Maschine ihn erreichen kann.

### Alarme: Regeln und Transaktionen (Step 7)

- `alarm-rules.ts` enthält alle Regeln ohne Datenbankcode. Jede Regel ändert den Alarm und gibt das
  Event zurück, oder `null`, wenn sich nichts ändert (idempotent). `AlarmsService` speichert.
- **Transaktion:** Alarm und `alarm_events`-Eintrag werden zusammen gespeichert oder gar nicht.
  Live-Events (`alarm:created`, `alarm:updated`) werden erst **nach dem Commit** gesendet.
- **Zeilensperre:** `changeAlarm()` lädt den Alarm mit `SELECT … FOR UPDATE`. Eine zweite Transaktion
  wartet, liest danach die neuesten Werte und prüft die Regel erneut. Ein quittierter Alarm kann
  deshalb nicht gleichzeitig noch eskalieren.
- `hotMachines` (Maschinen mit nicht behobenem Alarm) liegt im Speicher, damit nicht jede Messung eine
  DB-Abfrage braucht. Beim Start aus der DB geladen, nur nach erfolgreichem Speichern geändert.
  Quittieren ändert die Liste nicht.
- Der Datenempfang wartet nicht auf Alarme. Pro Maschine läuft nur eine Prüfung gleichzeitig
  (`busyMachines`). Nach einem Fehler versucht es die nächste passende Messung erneut. Grenze: eine
  kurze Überhitzung während eines DB-Ausfalls kann fehlen.
- Eskalation: 1 Maschinenbediener, 2 Schichtleiter, 3 Produktionsleiter. Sie läuft auch nach dem
  Abkühlen weiter. Nach einem langen Ausfall nur **eine** Stufe pro Prüfung, danach wieder 2 Minuten.
  Reaktivieren behält Stufe und Zeitpunkt. Die Uhrzeit kommt immer vom Backend, nicht von der DB.
- `GET /api/alarms` liefert `{ open, closed }` mit Verlauf; `limit` (1–200, Standard 50) gilt nur
  für geschlossene Alarme. **Seit 2026-12-28 anders**, siehe „Alarmliste mit Seiten und Filtern“.
- `OriginGuard` schützt das Quittieren: CORS verhindert nur das Lesen der Antwort, ein einfacher POST
  einer fremden Website käme trotzdem an. Gleiche Regel wie bei Socket.IO, kein Ersatz für eine
  Anmeldung.
- Für Step 9: Nach einem Verbindungsabbruch auch `GET /api/alarms` neu laden. Sehr selten können
  Live-Events in falscher Reihenfolge ankommen: pro Alarm die Version mit **mehr Events** behalten.
- Geprüft: Vitest mit nachgebauter DB, einmalig auch mit `schema.sql` in PGlite (lokales PostgreSQL,
  nicht im Projekt). **Nicht** automatisch geprüft: zwei Transaktionen, die gleichzeitig dieselbe
  Zeile sperren wollen, weil PGlite nur eine Verbindung hat.

### SSL

- Verbindung zu Supabase mit `ssl: { ca, rejectUnauthorized: true }` und dem heruntergeladenen
  CA-Zertifikat: verschlüsselt **und** prüft, dass der Server wirklich Supabase ist (Schutz vor
  Man-in-the-Middle).
- `env.ts` lehnt `?sslmode=…` in `DATABASE_URL` ab, weil das die strengen Einstellungen im Code
  überschreiben könnte. Das Zertifikat ist öffentlich und darf in Git.

### Session Pooler

- `DATABASE_URL` nutzt den **Session Pooler von Supabase (Port 5432)**: funktioniert über IPv4
  (die direkte Verbindung braucht IPv6) und passt zu einem dauerhaft laufenden Server, der eigene
  Verbindungen hält. Der Transaction Pooler (6543) ist für Serverless gedacht.
- Pool im Backend: max. 5 Verbindungen, 10 s Timeouts, 3 Verbindungsversuche beim Start.

### REST-API und Live-Daten (Step 6)

- REST liefert Anfangszustand und Verlauf, Socket.IO sendet danach nur Änderungen. Nach einem
  Verbindungsabbruch muss das Dashboard `GET /api/machines` erneut laden (verpasste Events).
- `machine:update` enthält **eine Liste** der geänderten Maschinen: `machineId`, `status`,
  `temperature`, `speed`, `updatedAt`. Im Speicher liegt nur der **letzte Zustand** pro Maschine,
  nach einem Neustart ist `live` deshalb `null`, bis Daten kommen.
- Drosselung: Das erste Update geht sofort raus, dann läuft 1 s lang ein Timer. Währenddessen werden
  Änderungen gesammelt (der neueste Wert gewinnt) und danach zusammen gesendet. Updates einfach zu
  verwerfen könnte den letzten Wert verlieren.
- CORS gilt nicht für WebSocket-Verbindungen. Deshalb prüft `SocketIoAdapter` zusätzlich den
  `Origin`-Header (`allowRequest`). Clients ohne `Origin` (z. B. Skripte) sind wie bei REST erlaubt;
  das ist kein Ersatz für eine Anmeldung. Der Adapter wird in `main.ts` gesetzt, weil der
  Gateway-Decorator schon vor dem Laden der `.env` ausgewertet wird.
- Verlauf: `minutes` 1–1440 (Standard 60), nur abgeschlossene Minuten, Lücken bleiben leer. Mehrere
  Zeilen derselben Minute werden **nur für die Antwort** zusammengefasst: Teile und Sekunden
  addieren, höchstes Maximum, Durchschnitte **nach Sekunden gewichtet**.
- `overrides` in `package.json`: `socket.io-client` (nur für Tests) brachte ein `ws` mit bekannter
  Sicherheitslücke mit, deshalb ist dort `ws ^8.23.1` festgelegt. Entfernen, sobald `engine.io-client`
  selbst eine sichere Version verwendet.

### OEE (Step 8)

- `calculateOee()` ist eine **reine Funktion** (keine DB, kein NestJS, keine Uhr). `OeeService` holt
  mit **einer** SQL-Abfrage die Summen pro Maschine (`SUM … GROUP BY machine_id`).
- **Erst addieren, dann rechnen.** Der Durchschnitt der Minutenprozente wäre falsch. Zwei Zeilen
  derselben Minute (Neustart) werden einfach addiert.
- `null` = nicht berechenbar, `0` = echtes Ergebnis. Ohne Daten ist die OEE `null`. Gibt es Daten, aber
  keine Laufzeit oder keine Teile, ist sie **0** (eine Maschine, die nur steht, soll auffallen).
  Einzelne Faktoren bleiben `null`, wenn durch 0 geteilt würde.
- Leerlauf **und** Störungen verringern die Verfügbarkeit. Zeit ohne Daten zählt nicht.
- Die Leistung wird **nicht auf 100 % begrenzt**: Höhere Werte können auf einen zu niedrigen Idealwert
  hinweisen oder bei sehr kurzer Laufzeit entstehen. `recordedSeconds` zeigt die Datenbasis.
- `GET /api/oee` (alle Maschinen, auch ohne Daten) und `GET /api/machines/:id/oee`. `minutes` 1–1440,
  Standard **480** (8 h = typische Schichtlänge, rollierend, keine feste Schicht). `minutes` statt
  `from`/`to`, weil es einfacher ist. Antwort als Anteile (0,8 = 80 %), ohne Rundung.
- Keine Gesamt-OEE für alle Maschinen, weil ein einfacher Durchschnitt irreführend sein kann.
- OEE und Diagramme nutzen `getLastCompleteMinutes()`: nur abgeschlossene Minuten.
- PostgreSQL liefert die Summen als `bigint`, der Treiber gibt sie als **Text** zurück → `Number()`.
- Für Step 9: kein Live-Event, OEE einmal pro Minute neu laden. `null` als „–“ oder „Keine Daten“
  anzeigen, `0` als „0 %“. Auswahl 1 h / 8 h / 24 h möglich.
- Geprüft: Vitest und einmalig echtes SQL in PGlite (Summen, Zeitgrenzen, doppelte Minute, ohne Daten).

### Frontend (Step 9)

> Stand vor dem Redesign. Maschinenkarten, Auswahlliste und Farben sind seit 2026-12-25 ersetzt.
> Der heutige Aufbau steht in [COMPONENTS.md](COMPONENTS.md) und [DESIGN.md](DESIGN.md).

- Aufteilung: 9.1 Grundgerüst + Maschinenkarten per REST, 9.2 Live-Daten + Verbindungsstatus,
  9.3 OEE (1 h / 8 h / 24 h), 9.4 Diagramme, 9.5 Alarmliste + Quittieren, 9.6 Abschluss/README.
- Daten lädt der **Browser** (`Dashboard` mit `'use client'`), nicht der Next.js-Server: ein Weg für
  REST und später Socket.IO, CORS ist im Backend schon passend eingestellt.
- `NEXT_PUBLIC_BACKEND_URL` wird beim Build in den Browser-Code eingebaut (Änderung → neu starten
  bzw. neu bauen). Fehlt sie, zeigt die Seite einen klaren Hinweis statt eines versteckten Standards.
- `api.ts`: 10 s Timeout, prüft `response.ok` (fetch wirft bei 404/500 keinen Fehler), deutsche
  Fehlermeldungen für die Oberfläche.
- Zustand als ein Typ `LoadState` (`loading` | `error` | `ready`). `setState` erst, wenn die Antwort
  da ist; die Cleanup-Funktion (`isCurrent = false`) verhindert, dass eine alte Antwort neuere Daten
  überschreibt (auch beim doppelten Effekt im React-Entwicklungsmodus).
- Status immer als Text **und** Farbe. Immer eine Nachkommastelle („62,3 °C“), damit nichts springt.
  Daten von einem früheren Tag zeigen auch das Datum.
- Kartenlayout: erste Zeile ID + Status-Badge (`shrink-0`, `whitespace-nowrap`), darunter der Name
  in voller Breite. Name neben dem Badge brach bei 5 Spalten mitten im Wort („Spritzgussmasch|ine“).
  Karte `h-full flex-col`, letzte Zeile `mt-auto`: gleiche Höhe pro Reihe, Fußzeilen auf einer Linie.
  Einmalig in Edge (Playwright, Scratch-Ordner) bei 375–1920 px gemessen.
- oxlint statt ESLint (wie im Backend) mit Plugins `react` (Hooks-Regeln) und `nextjs`.
  `typecheck` = `next typegen && tsc --noEmit`, weil `LayoutProps` von Next.js erzeugt wird.
- `create-next-app` mit `--empty`, ohne ESLint; `next-env.d.ts` ist in `.gitignore`.
  `frontend/AGENTS.md` ist doch seit 9.1 committet: harmloser Hinweis von Next.js für KI-Tools,
  `next dev` legt ihn ohnehin wieder an. Bleibt im Repo.
- Geprüft: Vitest, Build, Seite lädt (HTML, CSS, Backend-Adresse im Bundle). Darstellung mit echten
  Daten prüft Blagoj im Browser.

### Live-Daten im Frontend (9.2)

- `socket.ts`: eine Verbindung pro Dashboard, gleiche Adresse wie REST. Typisierte Events
  (`ServerToClientEvents`), das Dashboard sendet nichts. Socket.IO verbindet sich selbst neu
  (ca. 1 s, 2 s, 4 s, max. 5 s, leicht zufällig). Nur nach `io server disconnect` nicht → dann
  `socket.connect()` von Hand.
- `live.ts` (reine Funktionen, getestet): **neuerer Wert gewinnt** nach `updatedAt` (Serverzeit), nicht
  nach Ankunftsreihenfolge. `applyMachineUpdates()` ignoriert ältere/gleich alte Updates und unbekannte
  IDs. `keepNewerLive()` verbindet eine REST-Antwort mit den angezeigten Werten: Stammdaten aus REST,
  neuerer Live-Wert bleibt. Liefert REST `live: null` (Backend neu gestartet), gewinnt `null`, damit
  kein alter Status als aktuell erscheint.
- REST beim Start **und nach jedem `connect`** laden (verpasste Events). Am Anfang sind das zwei
  Requests: bewusst, so bleibt der Code einfach und die Seite zeigt auch ohne Socket.IO etwas.
  Ein Fehler beim Start heilt sich so von selbst, sobald das Backend wieder da ist.
- Ein **fehlgeschlagenes Neuladen** ersetzt angezeigte Daten nicht durch eine Fehlermeldung
  (`withLoadResult`); der Verbindungsstatus zeigt das Problem.
- Updates, die ankommen, solange die Startdaten noch laden, gehen verloren. Gewollt: das nächste
  kommt eine Sekunde später.
- Verbindungsstatus mit Text und Farbe: „Verbinde …“, „Live verbunden“, „Keine Live-Verbindung –
  neuer Versuch läuft“ (auch beim ersten Fehlschlag). Beim Abbruch bleiben die letzten Werte stehen,
  die Uhrzeit auf der Karte zeigt ihr Alter. Keine eigene Warnung, wenn nur der Simulator steht
  (seit dem Redesign doch: nach 10 s ohne neue Werte „Keine aktuellen Daten“, `useIsCurrent`).
- Im Fehlerzustand (Fehlerkasten) wird kein Verbindungsstatus angezeigt.
- `overrides` für `ws ^8.23.1` wie im Backend (gleiche Lücke über `engine.io-client`).
- Geprüft: Prettier, Typecheck, oxlint, Vitest (28 Tests), Build. Verhalten im Browser prüft Blagoj.

### OEE im Frontend (9.3)

- `useOee(minutes)` (eigener Hook, `components/use-oee.ts`): lädt `GET /api/oee` sofort, dann alle
  **60 s** per `setInterval` (neue Minuten gibt es nur einmal pro Minute; Werte können bis zu einer
  Minute nachhängen). Neuer Zeitraum → sofort laden; `isCurrent` verwirft späte Antworten des alten.
- Jeder gespeicherte Wert merkt sich seinen Zeitraum (`loaded.minutes`, `failedFor`). Passt er nicht
  zum gewählten, zeigt die Karte „lädt …“ statt alter Zahlen eines anderen Zeitraums.
- OEE wird **getrennt** von den Maschinen geladen: Fehler → kleiner Hinweis über den Karten, Karte
  „nicht verfügbar“ (oder alte Werte desselben Zeitraums bleiben), Live-Daten laufen weiter. Kein
  Neuladen nach Reconnect, der Minuten-Timer reicht.
- Zeitraum 1 h / 8 h / 24 h, Standard 8 h. Buttons mit `aria-pressed` in `role="group"`.
- Karte: OEE groß, darunter Verfügbarkeit/Leistung/Qualität und **Datenbasis** (`recordedSeconds`,
  „7 h 58 min“, nur volle Minuten, „unter 1 min“). `oee === null` → „Keine Daten im Zeitraum“,
  einzelner Faktor `null` → „–“, `0` → „0,0 %“, über 100 % unverändert.
- **Keine Ampelfarben** für die OEE: was „gut“ ist, hängt von Maschine und Branche ab.
- Geprüft: Prettier, Typecheck, oxlint, Vitest (39 Tests), Build. Verhalten im Browser prüft Blagoj.

### Diagramme (9.4)

- `usePeriodicLoad(key, load)`: **ein** Hook für OEE und Verlauf (sofort laden, alle 60 s neu,
  `isCurrent`, Daten nur zeigen, wenn ihr `key` zum aktuellen passt). `load` per `useCallback`
  mit denselben Abhängigkeiten wie der `key`. `useOee` nutzt ihn jetzt auch (Verhalten gleich).
- Verlauf für **eine** Maschine (Auswahlliste, Standard: erste), gleicher Zeitraum wie die OEE.
  Zwei Diagramme statt einer Achse mit °C und Teile/min (zwei Skalen auf einer Achse täuschen).
  Temperatur: Ø + Max, gestrichelte Linie an der Alarmgrenze (`ifOverflow="extendDomain"`).
  Geschwindigkeit: Ø, gestrichelt die Idealrate. Keine Sekundenwerte im Diagramm.
- `chart-data.ts` (rein, getestet): `toChartPoints()` setzt nach jeder Lücke **einen** `null`-Punkt
  (+ `connectNulls={false}`) → die Linie bricht ab statt eine Lücke zu überbrücken.
  `getTimeRange()` wie `getLastCompleteMinutes` im Backend: x-Achse zeigt immer den ganzen
  Zeitraum. `getTimeTicks()`: runde Zeiten (10 min / 1 h / 4 h).
- Farben aus einer auf Farbenblindheit geprüften Palette: Blau `#257de0`, Orange `#f47230`
  (Validator: bestanden; Orange < 3:1 Kontrast → Legende mit Text + Tabellenansicht nötig).
  Grenze Rot `#dc3c3d`, Ideal Grau. Linien 2 px, keine Punkte, keine Animation, Raster nur
  waagerecht. Legenden- und Tooltip-Text in Textfarbe, nicht in Linienfarbe.
- „Werte als Tabelle anzeigen“ (`<details>`, neueste Minute oben): für Screenreader und exakte Werte.
- `HistoryCharts` mit `memo` und nur einfachen Props: Live-Updates ändern die Maschinenliste jede
  Sekunde, die Diagramme (bis 1 440 Punkte) sollen dann nicht neu zeichnen.
- Recharts 3, `npm audit` sauber.
- Geprüft: Prettier, Typecheck, oxlint, Vitest (48 Tests), Build. Einmalig in Edge (Playwright,
  Scratch-Ordner, Fake-Backend) bei 1440 und 390 px angesehen: Lücken, Grenzlinie, Ticks,
  Tooltip. Gefunden und behoben: abgeschnittenes „Ideal“-Label, farbiger Tooltip-Text.
  Bekannt: Liegen Werte direkt an der Linie, kann die Linie durch das Label laufen.

### Alarmliste und Quittieren (9.5)

Stand Anfang Dezember. Was sich seitdem geändert hat, steht unter „Alarmliste mit Seiten und Filtern“.

- `useLiveData()` (`components/use-live-data.ts`): die ganze Live-Logik aus 9.2 (unverändert)
  plus Alarme. `Dashboard` ordnet nur noch die Bereiche an.
- `GET /api/alarms` beim Start und nach jedem `connect`; `alarm:created`/`alarm:updated` live.
  Die Alarmlisten gibt es schon vor der ersten REST-Antwort (`loaded: false`), damit ein früh
  ankommendes Live-Event nicht verloren geht.
- `alarms.ts` (rein, getestet): **pro Alarm gewinnt die Version mit mehr Events** (jede Änderung
  = genau ein Event, nie gelöscht). `upsertAlarm()` ordnet offen/geschlossen selbst zu
  (geschlossen = quittiert **und** behoben), neueste zuerst, max. 50 geschlossene (wie Backend).
  `mergeAlarmLists()` für REST-Neuladen mit derselben Regel.
- Quittieren: `POST`, die Antwort kommt sofort über `upsertAlarm` in die Liste (Live-Event danach
  wird als gleich alt ignoriert → nie doppelt). Button „Wird quittiert …“ + `disabled`, Fehler
  pro Alarm (403/404 mit eigener deutscher Meldung über `statusMessages` in `requestJson`).
  **Kein Bestätigungsdialog:** Quittieren ist idempotent und stoppt nur die Eskalation.
- Anzeige: offene Alarme **oben** (vor den Karten), Status als Text + Farbe („Nicht quittiert“/
  „Quittiert“, „Zu heiß“/„Behoben“), Stufe mit Rolle, „nächste Stufe um …“, Hinweis was zum
  Schließen fehlt, Verlauf (`alarm_events`) aufklappbar. Karte mit nicht behobenem Alarm: roter
  Rahmen + „Alarm aktiv“. Geschlossene Alarme unten, eingeklappt.
- Geprüft: Prettier, Typecheck, oxlint, Vitest (65 Tests), Build. Einmalig mit Fake-Backend in
  Edge (1440/390 px) angesehen, inkl. Klick auf „Quittieren“. Echter Ablauf mit
  `OVERHEAT_MACHINE` prüft Blagoj.

### Abschluss Step 9 (9.6)

- Alle Teilprojekte geprüft (2026-12-04): Simulator Typecheck; Backend Typecheck, Lint,
  122 Tests, Build; Frontend Prettier, Typecheck, Lint, 65 Tests, Build; `npm audit` überall 0.
- Unnötige Exporte entfernt (`isClosed`, `PERIODS`).
- README: Abschnitte „Dashboard“, „Wichtige Entscheidungen“, „Tests“ (ehrlich: UI und
  konkurrierende Sperren nicht automatisch geprüft), „Entstehung“ (mit Claude als
  Pair-Programming-Partner, auf Blagojs Wunsch, bewusst ohne Übertreibung), eine Alarm-Demo.
  Screenshots und Live-Link erst nach dem Deployment.
- `docs/gesamttest.md`: deutsche Checkliste für den Gesamttest mit echten Daten, im Repo,
  damit Leser sehen, wie getestet wurde.

### Deployment (Vorbereitung, 2026-12-04)

- Entscheidung (Blagoj): **Hetzner-VPS** für Backend + Simulator, **Vercel Hobby** für das
  Frontend, **öffentliches** GitHub-Repo unter `blagojramadanov`. Verworfen: Render Free (schläft
  nach 15 min; Wachhalten per Simulator-Traffic wäre fragil), Render Starter, Oracle Always Free
  (holt Instanzen unter 20 % CPU zurück). Vercel unterstützt Node 26.
- **Nie pushen oder bestellen ohne ausdrückliches OK.** Hetzner-Preis vor der Bestellung mit
  Blagoj prüfen (Preise 2026 gestiegen, Verfügbarkeit kleiner Pläne unklar).
- Geheimnis-Prüfung der ganzen Git-Historie (15 Commits): sauber. Nur Platzhalter/Testwerte in
  `.env.example`/`env.spec.ts`, nur noreply-E-Mail, alle `.env` ignoriert.
- `HOST` (optional) in `env.ts`/`main.ts`: auf dem Server `127.0.0.1`, damit das Backend nur über
  Caddy (HTTPS) erreichbar ist. Ohne `HOST` wie bisher alle Adressen (wichtig für `localhost`
  unter Windows, IPv4/IPv6).
- `deploy/`: zwei systemd-Dienste (eigener Benutzer `factorypulse`, `Restart=always`,
  `TimeoutStopSec=30` für das Speichern der laufenden Minute, Härtung), `Caddyfile`
  (Platzhalter-Domain), `deploy/README.md` (deutsche Schritt-für-Schritt-Anleitung). Simulator
  sendet an `127.0.0.1:3001` → API-Key verlässt den Server nicht. Auf dem Server einen **neuen**
  API-Key erzeugen. Die systemd-/Caddy-Dateien sind noch nicht auf einem echten Server getestet.
- Offen: Domain (eigene Domain oder Alternative) bei der Einrichtung klären.

### Deployment kostenlos (2026-12-14, ersetzt Hetzner)

- Entscheidung (Blagoj, endgültig): alles kostenlos, **keine Karte**. Render Free (Backend +
  Simulator in **einem** Dienst, Frankfurt) + Vercel Hobby + Supabase Free + **UptimeRobot**
  (alle 5 min `/api/health`). Repo ist öffentlich auf GitHub (`blagojramadanov/factorypulse`).
  Hetzner-Dateien liegen als Alternative in `deploy/vps/`.
- Domains (Vercel DNS): Dashboard `factorypulse.blagojramadanov.dev`, Backend
  `api.factorypulse.blagojramadanov.dev` (CNAME auf `<dienst>.onrender.com`).
- Render Free (offizielle Doku geprüft): 750 h/Monat pro Workspace (744 h = 1 Dienst dauerhaft),
  schläft nach 15 min ohne eingehenden Traffic, Aufwachen ca. 1 min, **5 GB ausgehend/Monat**,
  ohne Karte bei Überschreitung Stopp bis Monatsende. Keep-alive-Pings: Doku sagt nichts dazu.
- **GitHub Actions als Pinger verworfen:** Nutzungsbedingungen verbieten Nutzung „unrelated to the
  production, testing, deployment, or publication of the software project“. UptimeRobot statt
  cron-job.org, weil cron-job.org nach 30 s abbricht (Aufwachen dauert länger) und UptimeRobot
  „any use“ ohne Karte erlaubt. Am 2026-12-24 trotzdem als zweiter Wecker ausprobiert und am
  2026-12-25 wieder entfernt, weil GitHub ihn zu selten startete, siehe [DECISIONS.md](DECISIONS.md).
  Stand 2026-12-25: Ein UptimeRobot-Monitor ruft alle 5 min `/api/health` auf.
- `deploy/render-start.mjs`: startet Backend und Simulator als eigene Prozesse, Simulator an
  `127.0.0.1:$PORT` (Key bleibt auf dem Server). Stoppt einer → beide stoppen, Exit 1 → Render
  startet neu. SIGTERM wird genau einmal weitergegeben (`detached` unter Linux, eigene
  Prozessgruppe), damit das Backend die laufende Minute speichern kann. Lokal geprüft: Start und
  Absturzpfad. Der gesunde Lauf mit DB war nicht prüfbar, weil das Supabase-Projekt pausiert war.
- Frontend: `ApiError.backendUnavailable` (keine Antwort, Timeout, 502/503/504, kein JSON →
  Render-Warteseite). `lib/wake-up.ts`: bis **2 min** nach dem ersten Versuch → Zustand
  `starting` („Backend startet …“, gelb), neuer Versuch alle 5 s, danach echter Fehler.
  „Erneut versuchen“ startet das 2-min-Fenster neu. Fehler beim Neuladen ersetzen angezeigte
  Daten weiterhin nicht.
- Hintergrund-Tabs: nach **60 s** versteckt wird Socket.IO getrennt (`paused`, grau), beim
  Zurückkommen `connect` → REST neu laden. `usePeriodicLoad` lädt im Hintergrund nicht, holt
  Fälliges beim Zurückkommen nach; nach Fehler neuer Versuch nach **10 s** statt 60 s
  (`setTimeout`-Kette, Requests überlappen nie).
- Geprüft: Frontend Prettier, Typecheck, Lint, 75 Tests, Build; Backend Typecheck, Lint,
  127 Tests, Build; Simulator Typecheck.

### Alarmliste mit Seiten und Filtern, Schutz, CI (2026-12-28)

Anlass: Review durch einen erfahrenen Entwickler.

- **Gemessen (live):** 5 offene Alarme mit je 548–648 Events, `GET /api/alarms` 488 KB. Pro Alarm nur
  3 wichtige Events (1 RAISED, 2 ESCALATED), der Rest Paare aus CLEARED und REACTIVATED. Ursache: seit
  dem 23.12. nicht quittiert, der Simulator überhitzt jede Maschine etwa alle 10 Minuten wirklich.
- **Entscheidung (Blagoj): beim Lesen zusammenfassen.** Nichts gelöscht, keine Regel geändert.
- `Alarm` hat `eventCount` und `repeatCount` statt `events`. Gezählt wird in derselben Transaktion.
  Der höhere `eventCount` ist die neuere Version (vorher: die längere Event-Liste).
- `AlarmQueriesService` liest, `AlarmsService` ändert. Höchstens 50 Einträge pro Seite.
- Offene Alarme im Frontend: Die REST-Antwort gilt. Nur Änderungen, die nach dem Absenden der Anfrage
  live ankamen, werden noch einmal angewendet. Geschlossene Alarme merkt sich `closedIds`, damit ein
  verspätetes Event sie nicht wieder öffnet.
- „Offene Alarme“ ist bewusst ohne Filter: Ein Filter darf nie einen aktiven Alarm verstecken.
- **Quittieren (Entscheidung Blagoj):** `Origin` ist Pflicht, 10 Anfragen pro Minute und IP. Eine PIN
  wäre für Besucher der Demo ein zusätzlicher Schritt.
- `deploy/render-start.mjs` setzt `CLIENT_IP_HEADER=cf-connecting-ip`, in Render ist nichts einzustellen.
- Migration `002_add_alarm_list_indexes.sql`: zwei Indizes, führt Blagoj in Supabase aus. Der Code
  funktioniert auch ohne sie.
- Geprüft: alle automatischen Tests, einmalig echtes SQL in PGlite, Dashboard in Chrome (auch 390 px
  breit) mit einem lokalen Test-Backend. Kein Docker, keine Änderung an TLS.

### Weitere Entscheidungen

- `synchronize: false`: Tabellen kommen nur aus `schema.sql`/Migrationen, TypeORM ändert nichts.
- RLS auf allen Tabellen aktiv, keine Policies → Supabase-Public-API kommt nicht an die Daten;
  das Backend verbindet sich als Tabellenbesitzer.
- `env.ts` prüft alle Einstellungen beim Start und meldet alle Fehler auf einmal, **ohne Werte**.
- API-Key per Header `x-api-key`, Vergleich mit `timingSafeEqual` über SHA-256-Hashes (keine
  Timing-Angriffe). Key mindestens 32 Zeichen.
- `ValidationPipe` mit `whitelist` + `forbidNonWhitelisted`; DTO-Regeln für Bereiche, zusätzliche
  Regeln im Service (unbekannte Maschine, Ausschuss > Teile). Eine ungültige Messung lehnt den
  ganzen Request ab.
- Maschinen werden einmal beim Start geladen (nach Änderung in der DB Backend neu starten).
- Health Check gibt Fehlerdetails nur ins Server-Log, nicht an den Client.

## 4. Status

- [x] Step 1 – Projektstruktur und README
- [x] Step 2 – Simulator (5 Maschinen, Dry Run, Überhitzungs-Demo über `OVERHEAT_MACHINE`)
- [x] Step 3 – Datenbankschema und Seed
- [x] Step 4 – NestJS-Grundgerüst, SSL-Datenbankverbindung, Health Check
- [x] Step 5 – Datenempfang (API-Key, Validierung) und Minutenwerte speichern
- [x] Step 6 – REST-API für das Dashboard und Live-Daten mit Socket.IO
- [x] Step 7 – Temperaturalarme
- [x] Step 8 – OEE pro Maschine
- [x] Step 9 – Frontend-Dashboard
  - [x] 9.1 Grundgerüst und Maschinenkarten per REST
  - [x] 9.2 Live-Daten mit Socket.IO und Verbindungsstatus
  - [x] 9.3 OEE (1 h / 8 h / 24 h)
  - [x] 9.4 Diagramme
  - [x] 9.5 Alarmliste + Quittieren
  - [x] 9.6 Abschluss: README überarbeitet, Checkliste `docs/gesamttest.md` (Durchführung mit
    echten Daten durch Blagoj offen; enthält auch Neustart bei offenem Alarm und `Strg + C`)
- [x] **Deployment:** live unter <https://factorypulse.blagojramadanov.dev> (Commit `c86eb35`).
  Offen: Gesamttest live, optional Step 10.
- [ ] **Refactoring (ab 2026-12-20, Branch `refactor-types-components`):** Audit
  ([AUDIT.md](AUDIT.md)), Planungsdokumente in `docs/`, `AGENTS.md`, danach Typen und Komponenten.
- [x] **Redesign (2026-12-23 bis 2026-12-25, Branch `feat/redesign`):** alle Schritte aus
  [design/REDESIGN.md](design/REDESIGN.md) sind fertig, auch die README-Screenshots.
- [x] **Review (2026-12-28, Branch `feat/alarm-review`):** Alarmliste, Rate-Limit, Header, CI.

Hinweis (Windows): Wenn bei `npm test` alle Testdateien mit `reading 'config'` abbrechen, wurde der
Ordner mit kleinem `c:` geöffnet. Dann zuerst `cd C:\…\factorypulse\backend` (großes `C:`) ausführen.

## 5. Plan für die restlichen Steps

### Step 9 – Frontend-Dashboard

- Next.js + Tailwind CSS + Recharts + socket.io-client in `frontend/` (Teile siehe Abschnitt 3).
- Maschinenkarten (Status, Temperatur, OEE), Live-Diagramme, Alarmliste mit Quittieren-Button,
  Verbindungsstatus. Deutsche Oberfläche, verständliche Leerzustände/Fehler.

### Step 10 – Optional: KI-Schichtbericht

- Zusammenfassung einer Schicht (Kennzahlen + Alarme) per KI-API; Key nur in `.env`.

### Abschluss

- Deployment (Backend + Frontend), Zugangsdaten nur als Umgebungsvariablen der Plattform.
- README fertigstellen (Screenshots, Live-Link): erledigt.

## 6. Arbeitsweise

Die Regeln für die Arbeit am Code (Befehle, Commits, Geheimnisse, Sprache) stehen jetzt in
[AGENTS.md](../AGENTS.md) und den `AGENTS.md` der Teilprojekte.
