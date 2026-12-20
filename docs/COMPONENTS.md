> **DRAFT – to be rewritten by Blagoj**

# Komponenten und Hooks (Frontend)

Zielzustand nach dem Refactoring (Phase 3). Regel: **eine Datei, eine Komponente, eine Aufgabe.**
Wird eine Komponente größer als etwa 150 Zeilen oder macht sie zwei Dinge, wird sie geteilt.

```text
page.tsx (Server, nur Rahmen)
└── Dashboard ('use client')
    ├── DashboardHeader → ConnectionStatus, PeriodSelect
    ├── OpenAlarms → OpenAlarmCard → AlarmHistory
    ├── MachineGrid → MachineCard → StatusBadge, OeeSection
    ├── MachineCharts → MachineSelect, HistoryCharts → TemperatureChart, SpeedChart, MetricsTable
    └── ClosedAlarms → AlarmHistory
```

## Bausteine (`components/ui/`)

Kennen das Projekt nicht, nur Aussehen. Stile laut [DESIGN.md](DESIGN.md).

| Komponente | Props | Aufgabe |
|---|---|---|
| `Badge` | `tone: 'success' \| 'warning' \| 'danger' \| 'neutral'`, `children` | Runde Statusmarke (Text + Farbe) |
| `Button` | `onClick`, `disabled?`, `children` | Hauptaktion (rot, z. B. „Quittieren“, „Erneut versuchen“) |
| `Card` | `as?: 'div' \| 'article' \| 'section' \| 'details'`, `tone?: 'default' \| 'warning' \| 'danger'`, `className?`, `children` | Weißer Rahmen mit Schatten; `tone` färbt den Rand |
| `Notice` | `tone: 'muted' \| 'warning' \| 'error'`, `children` | Einzeilige Hinweise („lädt …“, „OEE konnte nicht geladen werden“) |
| `MessageBox` | `tone: 'warning' \| 'error'`, `title`, `children` | Großer Kasten für Seitenzustände („Backend startet …“, Fehler) |
| `ValueRow` | `label`, `value`, `strong?` | Eine Zeile „Bezeichnung … Wert“ in einer `<dl>` |

## Dashboard (`components/dashboard/`)

| Komponente | Props | Aufgabe |
|---|---|---|
| `Dashboard` | – | Holt Daten aus den Hooks, wählt den Seitenzustand und ordnet die Bereiche an |
| `DashboardHeader` | `connection`, `period`, `onPeriodChange` | Kopfzeile mit Verbindungsstatus und Zeitraum |
| `ConnectionStatus` | `state: ConnectionState` | Punkt + Text zum Zustand der Live-Verbindung |
| `PeriodSelect` | `value: PeriodMinutes`, `onChange` | Umschalter 1 h / 8 h / 24 h (`aria-pressed`) |

## Maschinen (`components/machines/`)

| Komponente | Props | Aufgabe |
|---|---|---|
| `MachineGrid` | `machines`, `now`, `oee: OeeState`, `periodLabel`, `hotMachineIds` | Abschnitt „Maschinen“ mit dem Raster der Karten |
| `MachineCard` | `machine`, `now`, `oee: CardOee`, `periodLabel`, `isHot` | Eine Maschine: Status, Temperatur, Grenze, Geschwindigkeit, letzte Aktualisierung |
| `StatusBadge` | `status: StatusKey` | Übersetzt den Maschinenstatus in Text und Farbe eines `Badge` |
| `OeeSection` | `oee: CardOee`, `periodLabel` | OEE-Teil einer Karte mit Faktoren und Datenbasis |

## Alarme (`components/alarms/`)

| Komponente | Props | Aufgabe |
|---|---|---|
| `OpenAlarms` | `alarms: AlarmsState`, `machineNames`, `now`, `onAcknowledge` | Abschnitt „Offene Alarme“ mit Lade-, Fehler- und Leerzustand |
| `OpenAlarmCard` | `alarm`, `machineName`, `now`, `onAcknowledge` | Ein offener Alarm mit Status, Stufe, Hinweis und Quittieren-Button |
| `ClosedAlarms` | `alarms: AlarmsState`, `machineNames`, `now` | Eingeklappte Liste geschlossener Alarme |
| `AlarmHistory` | `alarm`, `now` | Aufklappbarer Verlauf (`alarm_events`) |

## Diagramme (`components/charts/`)

| Komponente / Datei | Props | Aufgabe |
|---|---|---|
| `MachineCharts` | `machines`, `minutes`, `periodLabel` | Abschnitt „Verlauf“: merkt sich die gewählte Maschine |
| `MachineSelect` | `machines`, `value`, `onChange` | Auswahlliste der Maschinen |
| `HistoryCharts` | `machineId`, `maxTemperature`, `idealRatePerMin`, `minutes` | Lädt die Minutenwerte (`useMetrics`), zeigt Lade-/Leerzustand; mit `memo` |
| `TemperatureChart` | `points`, `range`, `maxTemperature` | Ø- und Max-Temperatur mit Alarmgrenze |
| `SpeedChart` | `points`, `range`, `idealRatePerMin` | Ø-Geschwindigkeit mit Idealrate |
| `MetricsTable` | `points`, `now` | Dieselben Werte als Tabelle (Screenreader, genaue Zahlen) |
| `chart-style.ts` | – | Farben, Höhe und gemeinsame Achsen-Einstellungen beider Diagramme |

## Hooks (`hooks/`)

| Hook | Rückgabe | Aufgabe |
|---|---|---|
| `useLiveData()` | `LiveData` | REST beim Start und nach jedem Verbinden, Socket.IO-Events, Aufwachen des Backends, Pause im Hintergrund-Tab, Quittieren |
| `useOee(minutes)` | `OeeState` | OEE aller Maschinen, jede Minute neu |
| `useMetrics(machineId, minutes)` | `PeriodicResult<ChartData>` | Minutenwerte einer Maschine, jede Minute neu |
| `usePeriodicLoad(key, load)` | `PeriodicResult<T>` | Gemeinsame Logik: sofort laden, alle 60 s neu, nach Fehler nach 10 s, nicht im Hintergrund |

Reine Funktionen ohne React liegen in `lib/` und haben Tests, zum Beispiel `loadMachines()` und
`withLoadResult()` (aus `useLiveData` herausgelöst), `applyMachineUpdates()` und `upsertAlarm()`.
