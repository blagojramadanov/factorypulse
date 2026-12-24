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
- Nach jedem Commit sendet das Backend `alarm:created` oder `alarm:updated`.

### 4. Dashboard

1. Beim Start lädt der Browser per REST: `GET /api/machines`, `GET /api/alarms`, `GET /api/oee`,
   `GET /api/machines/:id/metrics`.
2. Danach kommen Änderungen über Socket.IO. Nach jedem (Neu-)Verbinden lädt das Dashboard
   Maschinen und Alarme neu, weil Events in der Zwischenzeit verloren gehen. Schlägt nur das Laden
   der Alarme fehl, wird es nach 5 Sekunden erneut versucht.
3. OEE und Verlauf werden einmal pro Minute neu geladen (neue Minutenwerte gibt es nur einmal pro Minute).
4. Bei widersprüchlichen Daten gewinnt der **neuere** Wert: bei Maschinen nach `updatedAt`, bei
   Alarmen die Version mit mehr Events.

## Schnittstellen

| Schnittstelle | Inhalt |
|---|---|
| `POST /api/telemetry` | Messwerte vom Simulator (mit API-Key) |
| `GET /api/health` | Backend und Datenbank erreichbar? |
| `GET /api/machines` | Stammdaten und letzter Zustand |
| `GET /api/machines/:id/metrics?minutes=60` | Minutenwerte für die Diagramme |
| `GET /api/oee?minutes=480` | OEE aller Maschinen |
| `GET /api/machines/:id/oee?minutes=480` | OEE einer Maschine |
| `GET /api/alarms?limit=50` | Offene und geschlossene Alarme mit Verlauf |
| `POST /api/alarms/:id/acknowledge` | Alarm quittieren (nur vom Dashboard, `OriginGuard`) |
| Socket.IO `machine:update`, `alarm:created`, `alarm:updated` | Live-Änderungen |

Die Datentypen dazu stehen in [TYPES.md](TYPES.md).

## Betrieb (Live-Version)

```text
Browser ──HTTPS──► Vercel (Dashboard)
   └──HTTPS/WSS──► Render Free: ein Dienst mit Backend + Simulator ──► Supabase Free
UptimeRobot und GitHub Actions ── alle 5 min /api/health (halten den Dienst wach)
```

Backend und Simulator laufen in **einem** Render-Dienst (`deploy/render-start.mjs`). Der Simulator
sendet an `127.0.0.1`, der API-Key verlässt den Server also nie. Details: [deploy/README.md](../deploy/README.md).
