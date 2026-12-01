# FactoryPulse

**Lernprojekt inspiriert von Industrie 4.0**

FactoryPulse soll ein kleines Dashboard zur Produktionsüberwachung werden. Fünf simulierte Maschinen senden dafür jede Sekunde Daten. Es werden keine echten Maschinen angebunden und keine echten Produktionsdaten verwendet.

> **Status: in Entwicklung.** Der Simulator sendet Daten an das Backend. Dieses prüft sie und speichert Minutenwerte in der Datenbank. Aktuelle Zustände und Verläufe sind über eine REST-API abrufbar, Änderungen werden live über Socket.IO gesendet. Die übrigen Funktionen werden schrittweise umgesetzt.

## Funktionen und Projektstand

- [x] Simulator für fünf Maschinen (Temperatur, Geschwindigkeit, Status, Teile und Ausschuss)
- [x] Datenbankschema für Maschinen, Minutenwerte, Alarme und Alarmverlauf
- [x] NestJS-Grundgerüst mit verschlüsselter Datenbankverbindung und Statusabfrage (Health Check)
- [x] Datenempfang mit API-Schlüssel und Validierung
- [x] Speicherung von Minutenwerten in PostgreSQL
- [x] REST-API für das Dashboard und Live-Daten über Socket.IO
- [ ] Temperaturalarme mit Quittierung und Eskalation nach jeweils zwei Minuten
- [ ] OEE-Berechnung pro Maschine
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
| `frontend/` (folgt) | Zeigt das Dashboard an | Next.js, Tailwind CSS, Recharts |

Die Teilprojekte liegen in einem gemeinsamen Repository (Monorepo). Jedes erhält eine eigene `package.json` und kann unabhängig gestartet werden.

## Schnittstellen für das Dashboard

Über REST lädt das Dashboard den Anfangszustand und den Verlauf. Danach sendet das Backend Änderungen über Socket.IO.

| Schnittstelle | Inhalt |
|---|---|
| `GET /api/machines` | Stammdaten und letzter Zustand aller Maschinen (`live` ist `null`, solange seit dem Start des Backends keine Daten empfangen wurden) |
| `GET /api/machines/:id/metrics?minutes=60` | Gespeicherte Werte der letzten abgeschlossenen Minuten (1 bis 1440, Standard: 60) |
| Socket.IO-Event `machine:update` | Liste der geänderten Maschinen mit Status, Temperatur, Geschwindigkeit und Zeitpunkt, höchstens einmal pro Sekunde |

Im Browser kann nur die in `FRONTEND_URL` eingetragene Website auf diese Daten zugreifen. Das ersetzt keine Benutzeranmeldung, da Programme außerhalb des Browsers die Daten weiterhin abrufen können.

## OEE-Berechnung

**OEE = Verfügbarkeit × Leistung × Qualität**

| Faktor | Formel |
|---|---|
| Verfügbarkeit | Laufzeit ÷ erfasste Gesamtzeit |
| Leistung | Produzierte Teile ÷ (ideale Teile pro Minute × Laufzeit in Minuten) |
| Qualität | Gutteile ÷ produzierte Teile |

Vereinfachung: Die gesamte erfasste Zeit gilt als geplante Produktionszeit. Zeiträume ohne Daten werden nicht berücksichtigt.

## Bewusste Grenzen

- Die Maschinendaten sind simuliert. In einer echten Fabrik kämen zum Beispiel OPC UA oder MQTT infrage.
- Es ist keine Benutzeranmeldung vorgesehen. Wer Zugriff auf die Demo hat, wird Alarme quittieren können.
- Eskalationen sollen nur in der Anwendung angezeigt werden. Ein Versand per E-Mail oder SMS ist nicht vorgesehen.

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

### Zugangsdaten

Zugangsdaten gehören ausschließlich in lokale `.env`-Dateien oder in die Umgebungsvariablen der Hosting-Plattform, niemals in Git. Die Dateien `.env.example` dienen als Vorlage.
