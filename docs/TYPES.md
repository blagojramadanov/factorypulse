> **DRAFT – to be rewritten by Blagoj**

# Datenmodelle und Typen

Dieses Dokument beschreibt den **Zielzustand nach dem Refactoring** (Phase 3). Jeder Typname
bedeutet genau eine Sache.

Regeln:

- Antworttypen der API stehen im Backend in `backend/src/types/api.ts`. Das Frontend hat eine
  **Kopie** in `frontend/src/types/api.ts` (kein gemeinsames Paket, damit jedes Teilprojekt
  unabhängig bleibt). Ändert sich eine Antwort, werden beide Dateien zusammen geändert.
- Über JSON werden Zeitpunkte zu Text: Im Backend ist ein Feld `Date`, im Frontend `string`
  (ISO-Format, z. B. `"2026-12-02T13:32:05.000Z"`).
- Prozentwerte sind Anteile: `0.8` = 80 %. `null` = nicht berechenbar, `0` = echtes Ergebnis.
- `any` wird nicht verwendet. An den Grenzen (JSON vom Backend, Summen aus SQL) wird den Daten
  vertraut und der Typ angegeben, ohne sie zur Laufzeit zu prüfen. Das ist bewusst so, weil wir
  das Backend selbst schreiben.

## 1. Datenbank (`backend/database/schema.sql`)

| Tabelle | Felder | Bedeutung |
|---|---|---|
| `machines` | `id`, `name`, `ideal_rate_per_min`, `max_temperature` | Stammdaten, 5 Zeilen aus `seed.sql` |
| `machine_metrics` | `id`, `summary_id` (UUID, eindeutig), `machine_id`, `bucket_start`, `avg_temperature`, `max_temperature`, `avg_speed`, `running_seconds`, `idle_seconds`, `error_seconds`, `total_parts`, `scrap_parts` | Ein Minutenwert pro Maschine |
| `alarms` | `id`, `machine_id`, `type`, `trigger_value`, `threshold`, `escalation_level` (1–3), `raised_at`, `next_escalation_at`, `acknowledged_at`, `cleared_at` | Aktueller Zustand eines Alarms |
| `alarm_events` | `id`, `alarm_id`, `event_type`, `escalation_level`, `created_at` | Verlauf (wird nur ergänzt, nie geändert) |

Die Entities in `backend/src/<modul>/*.entity.ts` beschreiben diese Tabellen für TypeORM
(`Machine`, `MachineMetric`, `Alarm`, `AlarmEvent`).

## 2. Simulator → Backend

| Typ | Ort | Felder |
|---|---|---|
| `MachineStatus` | Simulator `machine.ts`, Backend `telemetry.dto.ts`, Frontend `types/api.ts` | `'running' \| 'idle' \| 'error'` (drei Kopien, siehe Regeln) |
| `Reading` (Simulator) / `ReadingDto` (Backend) | `simulator/src/machine.ts`, `backend/src/telemetry/telemetry.dto.ts` | `machineId`, `status`, `temperature` (°C), `speed` (Teile/min), `partsProduced`, `scrapParts` |
| `TelemetryDto` | Backend | `readings: ReadingDto[]` (1–50, jede Maschine höchstens einmal) |
| `MachineConfig` | `simulator/src/config.ts` | `id`, `name`, `idealRatePerMin`, `speedFactor`, `scrapRate`, `normalTemperature`, `maxTemperature` |

## 3. API-Antworten (`backend/src/types/api.ts` = `frontend/src/types/api.ts`)

| Typ | Felder | Verwendet in |
|---|---|---|
| `LiveState` | `status`, `temperature`, `speed`, `updatedAt` | Teil von `MachineWithState` |
| `MachineUpdate` | `LiveState` + `machineId` | Socket.IO `machine:update` (Liste) |
| `MachineWithState` | `id`, `name`, `idealRatePerMin`, `maxTemperature`, `live: LiveState \| null` | `GET /api/machines` |
| `MetricPoint` | `bucketStart`, `avgTemperature`, `maxTemperature` (gemessen, nicht die Grenze), `avgSpeed`, `runningSeconds`, `idleSeconds`, `errorSeconds`, `totalParts`, `scrapParts` | `GET /api/machines/:id/metrics` |
| `MachineOee` | `machineId`, `availability`, `performance`, `quality`, `oee` (je `number \| null`), `recordedSeconds`, `runningSeconds`, `totalParts`, `scrapParts` | `GET /api/oee` |
| `AlarmEventType` | `'RAISED' \| 'ESCALATED' \| 'ACKNOWLEDGED' \| 'CLEARED' \| 'REACTIVATED'` | |
| `AlarmEvent` | `id`, `alarmId`, `eventType`, `escalationLevel`, `createdAt` | `GET /api/alarms/:id/events` |
| `Alarm` | `id`, `machineId`, `type: 'TEMPERATURE_HIGH'`, `triggerValue`, `threshold`, `escalationLevel`, `raisedAt`, `nextEscalationAt`, `acknowledgedAt`, `clearedAt` (je `\| null`), `eventCount`, `repeatCount` (wie oft wieder zu heiß) | `GET /api/alarms`, `GET /api/alarms/open`, Quittieren, Socket.IO |
| `Page<T>` | `items: T[]`, `page` (ab 1), `pageSize`, `total` (alle Seiten zusammen) | `GET /api/alarms`, `GET /api/alarms/:id/events` |
| `AlarmEventKind` | `'main' \| 'repeats'` | `GET /api/alarms/:id/events` |
| `ServerToClientEvents` | `'machine:update'`, `'alarm:created'`, `'alarm:updated'` | Socket.IO, jetzt auch im Backend typisiert |

Im Backend heißt `Alarm` mit den beiden Anzahlen `AlarmWithCounts` (`alarms/alarm-counts.ts`); `Alarm`
ist dort die Entity (mit `Date`-Feldern). `Page<T>` steht in `config/page.ts`. `AlarmEventType` bleibt bei den
Alarmregeln in `alarm-rules.ts`.

## 4. Nur im Backend

| Typ | Ort | Bedeutung |
|---|---|---|
| `OeeTotals` | `oee/calculate-oee.ts` | Summen über den Zeitraum (Eingabe der Formel) |
| `OeeFactors` | `oee/calculate-oee.ts` | `availability`, `performance`, `quality`, `oee` (Ausgabe der Formel). **Vorher `OeeResult`** |
| `AlarmsQueryDto`, `AlarmEventsQueryDto` | `alarms/alarms.dto.ts` | Geprüfte Filter und Seiten (`PageQueryDto` in `config/page.ts`) |
| `AlarmState` | `alarms/alarm-rules.ts` | Der Teil eines Alarms, den die Regeln ändern |
| `MetricSummary` | `telemetry/minute-summary.ts` | Fertiger Minutenwert vor dem Speichern |
| `Env` | `config/env.ts` | Geprüfte Einstellungen aus `.env` |

## 5. Nur im Frontend

### `frontend/src/types/state.ts`

Die Datei gibt es noch nicht. `LoadState`, `LoadResult` und `ConnectionState` liegen bis dahin in
`frontend/src/lib/load-state.ts`, die anderen Typen neben ihrem Code.

| Typ | Werte | Bedeutung |
|---|---|---|
| `LoadState` | `loading` \| `starting` \| `error` (+ `message`) \| `ready` (+ `machines`, `receivedAt`) | Zustand der Maschinendaten |
| `LoadResult` | `LoadState` ohne `loading` | Ergebnis eines REST-Aufrufs |
| `LiveAlarms` | `open: Alarm[]`, `closedIds` | Offene Alarme und die Nummern der inzwischen geschlossenen (`lib/alarms.ts`) |
| `AlarmsState` | `LiveAlarms` + `loaded`, `failed`, `changeCount` | Alarme im Dashboard. Steigt `changeCount`, lädt die Alarmliste neu |
| `AlarmFilters` | `q`, `machineId`, `level`, `status`, `from`, `to` | Filter der Alarmliste (`lib/alarm-filters.ts`) |
| `AlarmView` | `filters: AlarmFilters`, `page` | Was in der Adresse der Seite steht |
| `Loaded<T>` | `data: T \| null`, `failed`, `isLoading`, `retry()` | Ergebnis von `useLoaded` |
| `ConnectionState` | `'connecting' \| 'connected' \| 'disconnected' \| 'paused'` | Socket.IO-Verbindung |
| `PeriodMinutes` | `60 \| 480 \| 1440` | Gewählter Zeitraum |
| `OeeState` | `byMachine: Map<string, MachineOee> \| null`, `failed` | Ergebnis von `useOee`. **Vorher `OeeResult`** |
| `PeriodicResult<T>` | `data: T \| null`, `failed` | Ergebnis von `usePeriodicLoad` |
| `LiveData` | `state`, `connection`, `alarms`, `retry()`, `acknowledge(id)` | Rückgabe von `useLiveData` |

### `frontend/src/types/charts.ts`

| Typ | Felder | Bedeutung |
|---|---|---|
| `ChartPoint` | `time` (ms), `avgTemperature`, `maxTemperature`, `avgSpeed` (je `number \| null`) | Ein Punkt im Diagramm; `null` = Lücke |
| `TimeRange` | `start`, `end` (ms) | Bereich der x-Achse |
| `ChartData` | `points: ChartPoint[]`, `range: TimeRange` | Geladene Daten beider Diagramme |
