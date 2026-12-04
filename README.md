# FactoryPulse

**Lernprojekt inspiriert von Industrie 4.0**

FactoryPulse soll ein kleines Dashboard zur Produktionsüberwachung werden. Fünf simulierte Maschinen senden dafür jede Sekunde Daten. Es werden keine echten Maschinen angebunden und keine echten Produktionsdaten verwendet.

> **Status: in Entwicklung.** Der Simulator sendet Daten an das Backend. Dieses prüft sie und speichert Minutenwerte in der Datenbank. Aktuelle Zustände und Verläufe sind über eine REST-API abrufbar, Änderungen werden live über Socket.IO gesendet. Bei zu hoher Temperatur entsteht ein Alarm, der quittiert werden kann und sonst eskaliert. Aus den Minutenwerten berechnet das Backend die OEE jeder Maschine. Ein erstes Dashboard zeigt den Zustand der Maschinen an. Die übrigen Funktionen werden schrittweise umgesetzt.

## Funktionen und Projektstand

- [x] Simulator für fünf Maschinen (Temperatur, Geschwindigkeit, Status, Teile und Ausschuss)
- [x] Datenbankschema für Maschinen, Minutenwerte, Alarme und Alarmverlauf
- [x] NestJS-Grundgerüst mit verschlüsselter Datenbankverbindung und Statusabfrage (Health Check)
- [x] Datenempfang mit API-Schlüssel und Validierung
- [x] Speicherung von Minutenwerten in PostgreSQL
- [x] REST-API für das Dashboard und Live-Daten über Socket.IO
- [x] Temperaturalarme mit Quittierung und Eskalation nach jeweils zwei Minuten
- [x] OEE-Berechnung pro Maschine
- [ ] Dashboard mit Maschinenkarten, Live-Diagrammen und Alarmliste
- [ ] Optional: KI-gestützter Schichtbericht

## Geplante Architektur

```text
Simulator ──HTTP POST──► NestJS-Backend ──Socket.IO──► Next.js-Dashboard
                               │
                               └──► PostgreSQL (Supabase)
```

| Ordner | Aufgabe | Technologien |
|---|---|---|
| `simulator/` | Erzeugt Maschinendaten | Node.js, TypeScript |
| `backend/` | Verarbeitet Daten, Alarme und OEE | NestJS, TypeORM, Socket.IO |
| `frontend/` (in Arbeit) | Zeigt das Dashboard an | Next.js, React, Tailwind CSS, Socket.IO, Recharts |

Die Teilprojekte liegen in einem gemeinsamen Repository (Monorepo). Jedes erhält eine eigene `package.json` und kann unabhängig gestartet werden.

## Schnittstellen für das Dashboard

Über REST lädt das Dashboard den Anfangszustand und den Verlauf. Danach sendet das Backend Änderungen über Socket.IO.

| Schnittstelle | Inhalt |
|---|---|
| `GET /api/machines` | Stammdaten und letzter Zustand aller Maschinen (`live` ist `null`, solange seit dem Start des Backends keine Daten empfangen wurden) |
| `GET /api/machines/:id/metrics?minutes=60` | Gespeicherte Werte der letzten abgeschlossenen Minuten (1 bis 1440, Standard: 60) |
| Socket.IO-Event `machine:update` | Liste der geänderten Maschinen mit Status, Temperatur, Geschwindigkeit und Zeitpunkt, höchstens einmal pro Sekunde |
| `GET /api/alarms?limit=50` | Alle offenen und die neuesten geschlossenen Alarme, jeweils mit Verlauf (`limit` gilt nur für geschlossene Alarme: 1 bis 200, Standard: 50) |
| `POST /api/alarms/:id/acknowledge` | Quittiert einen Alarm. Eine wiederholte Anfrage ändert nichts. |
| Socket.IO-Events `alarm:created` und `alarm:updated` | Neuer oder geänderter Alarm mit Verlauf |
| `GET /api/oee?minutes=480` | OEE aller Maschinen für die letzten abgeschlossenen Minuten (1 bis 1440, Standard: 480, also 8 Stunden) |
| `GET /api/machines/:id/oee?minutes=480` | OEE einer Maschine, mit denselben Werten |

Im Browser kann nur die in `FRONTEND_URL` eingetragene Website auf diese Daten zugreifen und Alarme quittieren. Das ersetzt keine Benutzeranmeldung, da Programme außerhalb des Browsers die Schnittstellen weiterhin nutzen können.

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
- Eskalationen sollen nur in der Anwendung angezeigt werden. Ein Versand per E-Mail oder SMS ist nicht vorgesehen.
- Wird eine Maschine während eines Datenbankausfalls nur kurz zu heiß, kann dieser Alarm fehlen. Ist sie danach noch zu heiß, wird der Alarm nachträglich angelegt.

## Installation

Voraussetzung ist Node.js 26 oder neuer. Die Anleitung wird mit jedem fertigen Teilprojekt ergänzt.

### Simulator ohne Backend testen

```bash
cd simulator
npm ci
npm run dry-run
```

Im Testmodus (Dry Run) werden die Maschinendaten nur im Terminal angezeigt und nicht gesendet. Mit `Strg + C` wird der Simulator beendet. Mit `npm run typecheck` lassen sich die TypeScript-Typen prüfen.

### Datenbank einrichten

1. Ein Projekt bei [Supabase](https://supabase.com) anlegen.
2. Im SQL Editor zuerst den Inhalt von `backend/database/schema.sql` ausführen.
3. Danach den Inhalt von `backend/database/seed.sql` ausführen. Dadurch werden die fünf Maschinen angelegt.

Wurde `schema.sql` schon ausgeführt, bevor es die Spalte `summary_id` gab, muss zusätzlich `backend/database/migrations/001_add_summary_id.sql` ausgeführt werden. Bei neuen Datenbanken ist das nicht nötig.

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

Weitere Befehle: `npm test` (Tests), `npm run typecheck` (Typprüfung) und `npm run lint` (Codeprüfung).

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

Um einen Alarm zu testen, in `simulator/.env` zum Beispiel `OVERHEAT_MACHINE=M-01` eintragen und den Simulator neu starten. Nach etwa 30 Sekunden sollte der Alarm unter <http://localhost:3001/api/alarms> erscheinen.

### Dashboard starten

1. `frontend/.env.example` nach `frontend/.env.local` kopieren. Dort steht nur die Adresse des Backends. Sie ist für alle sichtbar, die das Dashboard öffnen, und darf deshalb kein Geheimnis sein.
2. Backend und Simulator starten. Danach in einem weiteren Terminal das Dashboard starten:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

3. <http://localhost:3000> im Browser öffnen.

Zurzeit zeigt das Dashboard Status, Temperatur und Geschwindigkeit jeder Maschine. Die Werte werden live über Socket.IO aktualisiert, ohne die Seite neu zu laden. Oben steht, ob die Live-Verbindung besteht. Nach einem Verbindungsabbruch verbindet sich das Dashboard selbst neu und lädt den aktuellen Stand. Jede Karte zeigt außerdem die OEE mit Verfügbarkeit, Leistung und Qualität für die letzte Stunde, die letzten 8 oder 24 Stunden (einmal pro Minute aktualisiert). Darunter zeigen zwei Diagramme den Verlauf einer wählbaren Maschine: Temperatur mit Alarmgrenze und Geschwindigkeit mit Idealrate, pro Minute. Fehlen Daten, bricht die Linie ab, statt die Lücke zu überbrücken. Alle Werte gibt es auch als Tabelle. Offene Alarme stehen ganz oben, mit Eskalationsstufe und Verlauf, und lassen sich direkt quittieren. Die betroffene Maschinenkarte ist rot markiert. Geschlossene Alarme sind unten einsehbar.

Alarm-Demo: `OVERHEAT_MACHINE=M-01` in `simulator/.env` eintragen und den Simulator neu starten. Nach etwa 30 Sekunden erscheint der Alarm oben im Dashboard und eskaliert alle zwei Minuten, bis er quittiert wird. Geschlossen wird er erst, wenn er quittiert **und** die Maschine wieder abgekühlt ist (Eintrag entfernen und Simulator neu starten).

Weitere Befehle: `npm test`, `npm run typecheck`, `npm run lint` und `npm run build`.

### Zugangsdaten

Zugangsdaten gehören ausschließlich in lokale `.env`-Dateien oder in die Umgebungsvariablen der Hosting-Plattform, niemals in Git. Die Dateien `.env.example` dienen als Vorlage.
