> **DRAFT – to be rewritten by Blagoj**

# Architektur

## Überblick

```text
Simulator ──HTTP POST /api/telemetry (x-api-key)──► NestJS-Backend ──Socket.IO──► Next.js-Dashboard
  1 Messung pro Maschine und Sekunde                    │   ▲                        (im Browser)
                                                        │   └──── REST (GET/POST) ──────┘
                                                        ▼
                                         PostgreSQL bei Supabase (SSL, Session Pooler)
```

Drei Teilprojekte in einem Repository, jedes mit eigener `package.json`:

| Teil | Aufgabe |
|---|---|
| `simulator/` | Erzeugt Messwerte und sendet sie an das Backend |
| `backend/` | Prüft, speichert und berechnet; liefert REST-API und Live-Events |
| `frontend/` | Zeigt alles im Browser an |

## Datenfluss

### 1. Jede Sekunde: Messwerte empfangen

1. Der Simulator sendet eine Liste mit 5 Messungen (`TelemetryDto`) an `POST /api/telemetry`.
2. `ApiKeyGuard` prüft den Header `x-api-key`, `ValidationPipe` prüft die Felder.
3. `TelemetryService` prüft zusätzliche Regeln (bekannte Maschine, Ausschuss ≤ Teile) und nimmt die
   **Uhrzeit des Servers** als Zeitstempel.
4. Die Messung geht an drei Stellen:
   - `MetricsService`: addiert sie zur laufenden Minute (nur Summen im Speicher).
   - `LiveService`: merkt sich den letzten Zustand und sendet `machine:update` (höchstens 1× pro Sekunde).
   - `AlarmsService`: prüft die Temperatur gegen die Grenze (ohne auf die Datenbank zu warten).

### 2. Jede Minute: Minutenwerte speichern

- Alle 5 Sekunden schließt `MetricsService` fertige Minuten ab und speichert sie in `machine_metrics`.
- Jede Minute hat eine `summary_id` (UUID). `INSERT … ON CONFLICT DO NOTHING` verhindert doppelte
  Zeilen, wenn ein Speichern wiederholt wird.
- Ist die Datenbank nicht erreichbar, bleiben bis zu 300 Minutenwerte im Speicher.

### 3. Alarme

- Zu heiß → neuer Alarm (`alarms`) mit Eintrag `RAISED` in `alarm_events`, beides in einer Transaktion.
- Alle 5 Sekunden prüft ein Job `next_escalation_at` und erhöht die Stufe (alle 2 Minuten bis Stufe 3).
- Quittieren (`POST /api/alarms/:id/acknowledge`) stoppt die Eskalation. Geschlossen ist ein Alarm
  erst, wenn er quittiert **und** behoben ist.
- Nach jedem Commit sendet das Backend `alarm:created` oder `alarm:updated`, mit der **Anzahl** der
  Events (`eventCount`, `repeatCount`) statt mit dem Verlauf.
- Lesen und Ändern sind getrennt: `AlarmQueriesService` liest Seiten, `AlarmsService` ändert Alarme.

**Warum ein Alarm Hunderte Events haben kann:** Der Simulator überhitzt jede Maschine etwa alle zehn
Minuten. Quittiert niemand, kann der Alarm nicht schließen. Jede Überhitzung ergibt dann zwei weitere
Events (`REACTIVATED`, `CLEARED`) am selben Alarm. Das ist kein Flattern, die Hysterese funktioniert.
Beim Lesen werden diese Wiederholungen deshalb von den wichtigen Events getrennt.

### 4. Dashboard

1. Beim Start lädt der Browser per REST: `GET /api/machines`, `GET /api/alarms/open`,
   `GET /api/oee`, `GET /api/machines/:id/metrics` und eine Seite von `GET /api/alarms`.
2. Danach kommen Änderungen über Socket.IO. Nach jedem (Neu-)Verbinden lädt das Dashboard
   Maschinen und Alarme neu, weil Events in der Zwischenzeit verloren gehen. Schlägt nur das Laden
   der Alarme fehl, wird es nach 5 Sekunden erneut versucht.
3. OEE und Verlauf werden einmal pro Minute neu geladen (neue Minutenwerte gibt es nur einmal pro Minute).
4. Die Filter der Alarmliste stehen in der Adresse der Seite, gefiltert wird im Backend. Ändert sich
   ein Alarm live, lädt die Liste dieselbe Seite mit denselben Filtern neu.
5. Bei widersprüchlichen Daten gewinnt der **neuere** Wert: bei Maschinen nach `updatedAt`, bei
   Alarmen die Version mit dem höheren `eventCount`.

## Schnittstellen

| Schnittstelle | Inhalt |
|---|---|
| `POST /api/telemetry` | Messwerte vom Simulator (mit API-Key) |
| `GET /api/health` | Backend und Datenbank erreichbar? |
| `GET /api/machines` | Stammdaten und letzter Zustand |
| `GET /api/machines/:id/metrics?minutes=60` | Minutenwerte für die Diagramme |
| `GET /api/oee?minutes=480` | OEE aller Maschinen |
| `GET /api/machines/:id/oee?minutes=480` | OEE einer Maschine |
| `GET /api/alarms/open` | Alle offenen Alarme (höchstens einer pro Maschine), ohne Verlauf |
| `GET /api/alarms?page=1&pageSize=10&…` | Eine Seite der Alarmliste mit Filtern und Gesamtzahl (höchstens 50 pro Seite) |
| `GET /api/alarms/:id/events?kind=main` | Verlauf eines Alarms, seitenweise (`main` oder `repeats`) |
| `POST /api/alarms/:id/acknowledge` | Alarm quittieren (nur vom Dashboard, `OriginGuard`) |
| Socket.IO `machine:update`, `alarm:created`, `alarm:updated` | Live-Änderungen |

Vor allen REST-Endpunkten zählt `RateLimitGuard` die Anfragen pro IP-Adresse (nicht beim Simulator),
siehe [SECURITY.md](../SECURITY.md).

Die Datentypen dazu stehen in [TYPES.md](TYPES.md).

## Betrieb (Live-Version)

```text
Browser ──HTTPS──► Vercel (Dashboard)
   └──HTTPS/WSS──► Render Free: ein Dienst mit Backend + Simulator ──► Supabase Free
UptimeRobot ── alle 5 min /api/health (soll den Dienst wach halten)
```

Backend und Simulator laufen in **einem** Render-Dienst (`deploy/render-start.mjs`). Der Simulator
sendet an `127.0.0.1`, der API-Key verlässt den Server also nie. Details: [deploy/README.md](../deploy/README.md).
