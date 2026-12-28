# FactoryPulse

**Lernprojekt inspiriert von Industrie 4.0**

FactoryPulse ist ein kleines Dashboard zur Produktionsüberwachung. Fünf simulierte Maschinen senden jede Sekunde Daten. Das Backend verdichtet sie zu Minutenwerten, erkennt Temperaturalarme, berechnet die OEE und schickt Live-Daten an das Dashboard. Es werden keine echten Maschinen angebunden und keine echten Produktionsdaten verwendet.

**Live-Demo:** <https://factorypulse.blagojramadanov.dev>

> **Status:** Simulator, Backend und Dashboard sind fertig und live veröffentlicht. Die kostenlose Live-Version kann schlafen – beim ersten Aufruf zeigt das Dashboard bis zu zwei Minuten „Backend startet …“.

![Dashboard mit Produktionshalle, gewählter Maschine, Diagrammen und Alarmen](docs/images/dashboard-hell.png)

<details>
<summary>Dunkle Ansicht und Handy-Ansicht</summary>

<img src="docs/images/dashboard-dunkel.png" alt="Dashboard in der dunklen Ansicht" width="640"> <img src="docs/images/dashboard-handy.png" alt="Dashboard auf dem Handy" width="200">

</details>

*Die Bilder zeigen das Dashboard mit Testdaten.*

## Funktionen und Projektstand

- [x] Simulator für fünf Maschinen (Temperatur, Geschwindigkeit, Status, Teile und Ausschuss)
- [x] Datenbankschema für Maschinen, Minutenwerte, Alarme und Alarmverlauf
- [x] NestJS-Grundgerüst mit verschlüsselter Datenbankverbindung und Statusabfrage (Health Check)
- [x] Datenempfang mit API-Schlüssel und Validierung
- [x] Speicherung von Minutenwerten in PostgreSQL
- [x] REST-API für das Dashboard und Live-Daten über Socket.IO
- [x] Temperaturalarme mit Quittierung und Eskalation nach jeweils zwei Minuten
- [x] OEE-Berechnung pro Maschine
- [x] Dashboard mit OEE, Verlaufsdiagrammen und Alarmen
- [x] Animierte Produktionshalle, die sich nach den Live-Daten bewegt
- [x] Veröffentlichung (Deployment) mit Live-Link: <https://factorypulse.blagojramadanov.dev>
- [x] Alarmliste mit Filtern und Seiten, Rate-Limit, Sicherheits-Header und CI
- [ ] Optional: KI-gestützter Schichtbericht

## Dashboard

- **Produktionshalle:** Fünf gezeichnete Maschinen und ein Förderband bewegen sich so schnell, wie die Maschinen gerade arbeiten. Bei Leerlauf und Störung bremsen sie ab, Signallampen und Rauch zeigen den Zustand. Ist im Gerät „weniger Bewegung“ eingestellt, bleibt das Bild stehen.
- **Gewählte Maschine:** Ein Klick auf eine Maschine oder ihr Schild zeigt sie in einer Nahaufnahme mit Temperatur, Geschwindigkeit, OEE und Verlauf.
- **Live-Werte:** Status, Temperatur und Geschwindigkeit jeder Maschine werden jede Sekunde aktualisiert, ohne die Seite neu zu laden.
- **Verbindungsstatus:** Oben steht, ob die Live-Verbindung besteht. Nach einem Abbruch verbindet sich das Dashboard selbst neu und lädt den aktuellen Stand nach. Ist der Tab länger als eine Minute im Hintergrund, pausiert die Live-Verbindung und spart so Datenvolumen.
- **Aufwachen des Backends:** Die Live-Version läuft kostenlos und kann schlafen. Antwortet das Backend nicht, zeigt das Dashboard nach drei Sekunden „Backend startet …“ und eine stehende Halle ohne Werte. Es versucht es bis zu zwei Minuten lang von selbst weiter, statt sofort einen Fehler zu melden.
- **OEE:** Für die gewählte Maschine stehen dort OEE, Verfügbarkeit, Leistung und Qualität für die letzte Stunde oder die letzten 8 oder 24 Stunden. Die Datenbasis zeigt, wie viele Minuten Daten dahinterstehen.
- **Verlauf:** Zwei Diagramme für denselben Zeitraum: Temperatur mit Alarmgrenze und Geschwindigkeit mit Idealrate, pro Minute. Fehlen Daten, bricht die Linie ab, statt die Lücke zu überbrücken. Alle Werte gibt es auch als Tabelle.
- **Alarme:** Offene Alarme zeigen die drei Eskalationsstufen, den nächsten Eskalationszeitpunkt und den Verlauf. Sie lassen sich direkt quittieren. In der Halle hat die betroffene Maschine ein rotes Licht und Rauch, auf ihrem Schild steht „zu heiß“.
- **Alarmliste:** Alle Alarme lassen sich nach Text, Maschine, Stufe, Status und Zeitraum filtern und seitenweise ansehen. Die Filter stehen in der Adresse der Seite und bleiben beim Neuladen erhalten. Live-Änderungen laden dieselbe Seite mit denselben Filtern neu.
- **Barrierearm:** Status wird immer als Text und Farbe angezeigt. Alles lässt sich mit der Tastatur bedienen. Helle und dunkle Ansicht folgen der Einstellung des Geräts.

## Architektur

```text
Simulator ──HTTP POST──► NestJS-Backend ──Socket.IO──► Next.js-Dashboard
                               │
                               └──► PostgreSQL (Supabase)
```

| Ordner | Aufgabe | Technologien |
|---|---|---|
| `simulator/` | Erzeugt Maschinendaten | Node.js, TypeScript |
| `backend/` | Verarbeitet Daten, Alarme und OEE | NestJS, TypeORM, Socket.IO |
| `frontend/` | Zeigt das Dashboard an | Next.js, React, Tailwind CSS, Socket.IO, Recharts |

Die Teilprojekte liegen in einem gemeinsamen Repository (Monorepo). Jedes hat eine eigene `package.json` und kann unabhängig gestartet werden.

## Wichtige Entscheidungen

- **Minutenwerte statt Sekundenwerte:** Der Simulator sendet jede Sekunde, gespeichert wird aber ein Datensatz pro Maschine und Minute. Das sind 7 200 statt 432 000 Zeilen pro Tag.
- **Keine doppelten Daten:** Jede Minute erhält beim Abschließen eine eindeutige ID. Geht beim Speichern die Antwort der Datenbank verloren, erzeugt der zweite Versuch keine Dublette.
- **Eskalation in der Datenbank:** Der Zeitpunkt der nächsten Stufe steht in der Datenbank und nicht nur in einem Timer im Speicher. Die Eskalation läuft deshalb auch nach einem Neustart des Backends weiter.
- **Quittiert und behoben sind zwei Dinge:** Quittieren heißt „ein Mensch hat es gesehen“, behoben heißt „die Maschine ist wieder kühl“. Erst beides zusammen schließt den Alarm.
- **Hysterese:** Ein Alarm gilt erst 5 °C unter der Grenze als behoben, damit Messschwankungen ihn nicht ständig ein- und ausschalten.
- **REST für den Anfangszustand, Socket.IO für Änderungen:** Nach einem Verbindungsabbruch lädt das Dashboard den Stand per REST neu, weil Live-Ereignisse in der Zwischenzeit verloren gehen.
- **Der neuere Wert gewinnt:** Kommen Daten über REST und Socket.IO in ungünstiger Reihenfolge an, entscheidet der Zeitstempel des Servers bzw. bei Alarmen die Anzahl der Verlaufseinträge, nicht die Ankunftszeit.
- **Verlauf nur bei Bedarf:** Ein offener Alarm, den niemand quittiert, sammelt Hunderte Einträge „abgekühlt“ und „wieder zu heiß“. Das Dashboard bekommt deshalb nur die Anzahl, zeigt die wichtigen Ereignisse und fasst die Wiederholungen in einer Zeile zusammen. Gespeichert bleibt alles.
- **Herkunftsprüfung:** Nur die eingetragene Dashboard-Adresse darf im Browser Daten lesen und Alarme quittieren. Das ersetzt keine Anmeldung (siehe „Bewusste Grenzen“).

## Schnittstellen für das Dashboard

Über REST lädt das Dashboard den Anfangszustand und den Verlauf. Danach sendet das Backend Änderungen über Socket.IO.

| Schnittstelle | Inhalt |
|---|---|
| `GET /api/machines` | Stammdaten und letzter Zustand aller Maschinen (`live` ist `null`, solange seit dem Start des Backends keine Daten empfangen wurden) |
| `GET /api/machines/:id/metrics?minutes=60` | Gespeicherte Werte der letzten abgeschlossenen Minuten (1 bis 1440, Standard: 60) |
| Socket.IO-Event `machine:update` | Liste der geänderten Maschinen mit Status, Temperatur, Geschwindigkeit und Zeitpunkt, höchstens einmal pro Sekunde |
| `GET /api/alarms/open` | Alle offenen Alarme, höchstens einer pro Maschine |
| `GET /api/alarms?page=1&pageSize=10` | Eine Seite der Alarmliste, neueste zuerst, mit Gesamtzahl (`pageSize`: 1 bis 50). Filter: `q` (Maschine oder Alarmnummer), `machineId`, `level` (1 bis 3), `status` (`open`, `unacknowledged`, `acknowledged`, `closed`), `from` und `to` (Zeitpunkt des Auslösens) |
| `GET /api/alarms/:id/events?kind=main` | Verlauf eines Alarms, seitenweise. `main`: ausgelöst, eskaliert, quittiert. `repeats`: abgekühlt und wieder zu heiß |
| `POST /api/alarms/:id/acknowledge` | Quittiert einen Alarm, nur vom Dashboard aus (Header `Origin`). Eine wiederholte Anfrage ändert nichts. |
| Socket.IO-Events `alarm:created` und `alarm:updated` | Neuer oder geänderter Alarm mit der Anzahl seiner Ereignisse, ohne den Verlauf |
| `GET /api/oee?minutes=480` | OEE aller Maschinen für die letzten abgeschlossenen Minuten (1 bis 1440, Standard: 480, also 8 Stunden) |
| `GET /api/machines/:id/oee?minutes=480` | OEE einer Maschine, mit denselben Werten |

Im Browser kann nur die in `FRONTEND_URL` eingetragene Website auf diese Daten zugreifen und Alarme quittieren. Das ersetzt keine Benutzeranmeldung, da Programme außerhalb des Browsers die Schnittstellen weiterhin nutzen können. Pro IP-Adresse und Schnittstelle sind 120 Anfragen pro Minute erlaubt, beim Quittieren 10. Der Simulator ist davon ausgenommen. Alle Schutzmaßnahmen beschreibt [SECURITY.md](SECURITY.md).

## Temperaturalarme

- **Auslösen:** Ein Alarm entsteht, wenn die Temperatur über dem Grenzwert der Maschine liegt.
- **Beheben:** Als behoben gilt er erst, wenn die Temperatur mindestens 5 °C unter dem Grenzwert liegt. Diese Hysterese verhindert, dass kleine Messschwankungen den Alarm ständig ein- und ausschalten.
- **Quittieren:** Damit bestätigt jemand, den Alarm gesehen zu haben. Die Eskalation wird beendet.
- **Schließen:** Ein Alarm ist erst geschlossen, wenn er quittiert **und** behoben ist. Wird die Maschine vorher erneut zu heiß, wird ein bereits behobener Alarm wieder aktiv. Nach dem Schließen entsteht ein neuer Alarm.
- **Eskalieren:** Ein neuer Alarm hat Stufe 1. Solange ihn niemand quittiert, steigt die Stufe alle zwei Minuten, auch wenn die Maschine schon abgekühlt ist: Maschinenbediener (1), Schichtleiter (2), Produktionsleiter (3). Da der nächste Zeitpunkt in der Datenbank steht, geht die Eskalation auch nach einem Neustart des Backends weiter.

Jede Änderung wird zusammen mit einem Eintrag im Alarmverlauf in einer Transaktion gespeichert.

## OEE-Berechnung

**OEE = Verfügbarkeit × Leistung × Qualität**

| Faktor | Formel |
|---|---|
| Verfügbarkeit | Laufzeit ÷ erfasste Gesamtzeit |
| Leistung | Produzierte Teile ÷ (ideale Teile pro Minute × Laufzeit in Minuten) |
| Qualität | Gutteile ÷ produzierte Teile |

Vereinfachung: Die gesamte erfasste Zeit gilt als geplante Produktionszeit. Leerlauf und Störungen verringern deshalb die Verfügbarkeit. Zeiträume ohne Daten werden nicht berücksichtigt.

**Beispiel** (ideal: 12 Teile pro Minute): In 60 Minuten läuft eine Maschine 48 Minuten und produziert 540 Teile, davon 27 Ausschuss.

- Verfügbarkeit: 48 ÷ 60 = 80 %
- Leistung: 540 ÷ (12 × 48) = 93,75 %
- Qualität: 513 ÷ 540 = 95 %
- **OEE: 71,25 %**

**Zeitraum:** Standardmäßig zählen die letzten 8 Stunden, eine typische Schichtlänge. Dieser Zeitraum wandert mit der aktuellen Uhrzeit mit und entspricht keiner festen Schicht. Zuerst werden alle Werte des Zeitraums addiert, erst danach wird gerechnet. Ein Durchschnitt der Minutenprozente wäre falsch, weil Minuten mit wenigen Teilen dann genauso viel zählen würden wie Minuten mit vielen.

**Sonderfälle:** Die Schnittstellen liefern Anteile statt Prozentwerte (`0.8` = 80 %). `null` bedeutet „nicht berechenbar“, `0` ist ein echtes Ergebnis.

| Fall | Verfügbarkeit | Leistung | Qualität | OEE |
|---|---|---|---|---|
| Keine Daten | `null` | `null` | `null` | `null` |
| Keine Laufzeit und keine Teile | `0` | `null` | `null` | `0` |
| Laufzeit, aber keine Teile | berechnet | `0` | `null` | `0` |
| Nur Ausschuss | berechnet | berechnet | `0` | `0` |

Die Leistung wird nicht auf 100 % begrenzt. Ein höherer Wert kann bedeuten, dass der Idealwert zu niedrig ist. Auch bei sehr kurzen Laufzeiten kann er vorkommen.

## Bewusste Grenzen

- Die Maschinendaten sind simuliert. In einer echten Fabrik kämen zum Beispiel OPC UA oder MQTT infrage.
- Es ist keine Benutzeranmeldung vorgesehen. Wer Zugriff auf die Demo hat, kann Alarme quittieren.
- Eskalationen werden nur in der Anwendung angezeigt. Ein Versand per E-Mail oder SMS ist nicht vorgesehen.
- Wird eine Maschine während eines Datenbankausfalls nur kurz zu heiß, kann dieser Alarm fehlen. Ist sie danach noch zu heiß, wird der Alarm nachträglich angelegt.
- OEE und Diagramme werden einmal pro Minute neu geladen, weil neue Minutenwerte nur einmal pro Minute entstehen. Sie können deshalb bis zu einer Minute nachhängen.

## Installation

Voraussetzung ist Node.js 26 oder neuer.

### Simulator ohne Backend testen

```bash
cd simulator
npm ci
npm run dry-run
```

Im Testmodus (Dry Run) werden die Maschinendaten nur im Terminal angezeigt und nicht gesendet. Mit `Strg + C` wird der Simulator beendet.

### Datenbank einrichten

1. Ein Projekt bei [Supabase](https://supabase.com) anlegen.
2. Im SQL Editor zuerst den Inhalt von `backend/database/schema.sql` ausführen.
3. Danach den Inhalt von `backend/database/seed.sql` ausführen. Dadurch werden die fünf Maschinen angelegt.

Wurde `schema.sql` schon ausgeführt, bevor es die Spalte `summary_id` gab, muss zusätzlich `backend/database/migrations/001_add_summary_id.sql` ausgeführt werden. Für die Indizes der Alarmliste gibt es `002_add_alarm_list_indexes.sql`. Bei neuen Datenbanken ist beides nicht nötig.

Row Level Security (RLS) ist für alle Tabellen aktiviert. Da es keine Zugriffsregeln (Policies) gibt, sind die Daten nicht über die öffentliche API von Supabase zugänglich.

### Backend starten

1. In Supabase das SSL-Zertifikat herunterladen und als `backend/certs/supabase-ca.crt` speichern.
2. `backend/.env.example` nach `backend/.env` kopieren und die Werte eintragen. Für `DATABASE_URL` wird die Adresse des **Session Poolers** (Port 5432) verwendet.
3. Einen zufälligen Wert für `TELEMETRY_API_KEY` erzeugen:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

4. Das Backend starten:

   ```bash
   cd backend
   npm ci
   npm run start:dev
   ```

Unter <http://localhost:3001/api/health> sollte danach `{"status":"ok","database":"connected"}` erscheinen.

### Simulator mit Backend starten

1. `simulator/.env.example` nach `simulator/.env` kopieren.
2. Bei `TELEMETRY_API_KEY` denselben Wert wie in `backend/.env` eintragen.
3. Das Backend starten. Danach in einem zweiten Terminal den Simulator starten:

   ```bash
   cd simulator
   npm ci
   npm start
   ```

Sobald eine Minute abgeschlossen ist, speichert das Backend pro Maschine einen Minutenwert. Das dauert nach dem Minutenwechsel normalerweise nur wenige Sekunden.

### Dashboard starten

1. `frontend/.env.example` nach `frontend/.env.local` kopieren. Dort steht nur die Adresse des Backends. Sie ist für alle sichtbar, die das Dashboard öffnen, und darf deshalb kein Geheimnis sein.
2. Backend und Simulator starten. Danach in einem dritten Terminal das Dashboard starten:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

3. <http://localhost:3000> im Browser öffnen.

### Alarm-Demo

1. In `simulator/.env` zum Beispiel `OVERHEAT_MACHINE=M-01` eintragen und den Simulator neu starten.
2. Nach etwa 30 Sekunden erscheint der Alarm im Dashboard unter „Offene Alarme“ (und unter <http://localhost:3001/api/alarms/open>). Ohne Quittierung eskaliert er alle zwei Minuten.
3. Mit „Quittieren“ endet die Eskalation. Geschlossen wird der Alarm erst, wenn die Maschine wieder abgekühlt ist: Eintrag entfernen und den Simulator neu starten.

### Veröffentlichung

Die Live-Version unter <https://factorypulse.blagojramadanov.dev> läuft kostenlos: Backend und Simulator gemeinsam auf Render, das Dashboard auf Vercel, die Datenbank bei Supabase. Ein UptimeRobot-Monitor ruft alle 5 Minuten `/api/health` auf, damit das Backend seltener einschläft. Die Anleitung und die Grenzen der kostenlosen Pläne beschreibt [deploy/README.md](deploy/README.md). Eine Alternative mit eigenem Server steht in [deploy/vps/](deploy/vps/README.md).

### Zugangsdaten

Zugangsdaten gehören ausschließlich in lokale `.env`-Dateien oder in die Umgebungsvariablen der Hosting-Plattform, niemals in Git. Die Dateien `.env.example` dienen als Vorlage.

## Tests

| Teilprojekt | Befehle | Was geprüft wird |
|---|---|---|
| `simulator/` | `npm run typecheck` | TypeScript-Typen |
| `backend/` | `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` | Einstellungen, Minutenwerte, Live-Daten, Maschinen und Verlauf, Alarmregeln und Transaktionen, Filter und Seiten, Rate-Limit und Sicherheits-Header, OEE-Formel |
| `frontend/` | `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` | Formatierung, Schnittstellenaufrufe und Fehlerarten, Warten auf ein startendes Backend, Zusammenführen von Live-Daten und Alarmen, Filter in der Adresse, Sicherheits-Header, Eskalation, Diagrammdaten, Regeln und Bewegung der Produktionshalle |

GitHub Actions führt diese Befehle und `npm audit` bei jedem Pull Request aus (`.github/workflows/ci.yml`). Dependabot schlägt wöchentlich Updates vor.

Die Tests prüfen die Logik, nicht die Oberfläche. Die Abfragen für Alarme und OEE wurden zusätzlich einmalig mit dem echten Schema in PGlite (lokales PostgreSQL) geprüft. **Nicht** automatisch geprüft sind die Darstellung im Browser und zwei Transaktionen, die gleichzeitig denselben Alarm sperren wollen. Den Ablauf mit echten Daten beschreibt die Checkliste [docs/gesamttest.md](docs/gesamttest.md).

## Entstehung

Ich habe FactoryPulse mit Claude (einer KI von Anthropic) als Pair-Programming-Partner entwickelt. Die Designentscheidungen habe ich Schritt für Schritt getroffen und nachvollzogen. Deshalb kann ich jeden Teil des Projekts erklären.
