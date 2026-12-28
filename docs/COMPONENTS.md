> **DRAFT – to be rewritten by Blagoj**

# Komponenten und Hooks (Frontend)

Stand nach dem Redesign ([design/REDESIGN.md](design/REDESIGN.md)). Regel: **eine Datei,
eine Komponente, eine Aufgabe.** Wird eine Komponente größer als etwa 150 Zeilen oder macht sie
zwei Dinge, wird sie geteilt. Dateinamen in Kleinbuchstaben mit Bindestrich:
`FactoryHall` liegt in `factory-hall.tsx`.

```text
page.tsx (Server, nur Rahmen)
└── Dashboard ('use client')
    ├── DashboardHeader → ConnectionStatus, Clock
    ├── ProductionSummary (Schlagzeile, Teile pro Minute, offene Alarme)
    ├── FactoryHall (vor den ersten Daten mit fünf Platzhaltern)
    │   ├── HallBackground
    │   ├── MachineDrawing → CncMill | Lathe | InjectionMolder | AssemblyRobot | Packager | UnknownMachine
    │   │                    └── SignalTower, Smoke
    │   ├── ConveyorBelt → BeltSection → BeltItem, BeltGate
    │   └── MachinePlate
    ├── LoadMessage (nur solange es keine Daten zu zeigen gibt)
    ├── MachineDetail → StatusDot, PeriodSelect
    │   ├── MachineCloseUp
    │   ├── OeeSection → OeeFactor
    │   └── HistoryCharts → TemperatureChart, SpeedChart (je mit ChartLegend), MetricsTable
    ├── OpenAlarms → OpenAlarmCard → EscalationSteps, AlarmHistory
    └── AlarmList → AlarmFilterBar, AlarmTable → AlarmRow → AlarmHistory, Pagination

AlarmHistory → Disclosure → AlarmRepeats → Pagination
```

## Dashboard (`components/dashboard/`)

| Komponente | Props | Aufgabe |
|---|---|---|
| `Dashboard` | – | Holt Daten aus den Hooks, wählt den Seitenzustand, merkt sich gewählte Maschine und Zeitraum |
| `DashboardHeader` | `connection` (`null` = nicht anzeigen, siehe `getShownConnection`) | Logo, Verbindungsstatus und Uhr |
| `ConnectionStatus` | `state` | Punkt + Text zum Zustand der Live-Verbindung |
| `Clock` | – | Uhrzeit, jede Sekunde neu. Eigene Komponente, damit nur sie neu gezeichnet wird |
| `ProductionSummary` | `headline`, `partsPerMinute`, `openAlarmCount` | Schlagzeile, Teile pro Minute, offene Alarme (`null` = „–“) |
| `LoadMessage` | `state`, `onRetry` | Erklärung unter der Halle: Backend startet, Fehler mit „Erneut versuchen“, keine Maschinen |
| `PeriodSelect` | `value`, `onChange` | Umschalter 1 h / 8 h / 24 h für OEE und Diagramme (`aria-pressed`) |
| `StatusDot` | `tone` | Farbiger Punkt zum Zustand einer Maschine, immer neben einem Text |

`Dashboard`, `ConnectionStatus`, `PeriodSelect` und `StatusDot` liegen noch direkt in `components/`. Verschoben
werden sie erst beim restlichen Refactoring (siehe unten).

## Halle (`components/hall/`)

| Komponente | Props | Aufgabe |
|---|---|---|
| `FactoryHall` | `machines`, `hotMachineIds`, `isCurrent`, `selectedId`, `onSelect`, `closeUp` | Das eine SVG mit Wand, Maschinen und Band, darunter die Schilder. Startet `useMachineAnimation`. Ohne `onSelect` (Halle wartet noch auf Daten) ist nichts wählbar |
| `HallBackground` | `machineCount` | Dachträger, Lampen, Boden mit gelber Linie |
| `MachineDrawing` | `machine`, `position`, `isHot`, `isCurrent`, `registerDraw`, `onSelect` | Wählt zur Maschinen-ID die passende Zeichnung, stellt sie an ihren Platz und setzt die CSS-Klassen für den Zustand. Die `id` der Gruppe braucht die Nahaufnahme |
| `machines/CncMill` … `Packager` | `machineId`, `registerDraw` | Zeichnung einer Maschine und ihre Funktion, die ein Bild der Bewegung setzt |
| `machines/UnknownMachine` | – | Neutrale Maschine für unbekannte IDs, damit die Seite nie abstürzt |
| `machines/CncMillPanel` | `screenRef` | Bedienfeld der Fräse, ausgelagert, damit `CncMill` klein bleibt |
| `machines/draw-chips.ts` | – | Bewegt die Späne von Fräse und Drehmaschine (Funktion, keine Komponente) |
| `SignalTower` | `x`, `y` | Signalsäule mit rotem, gelbem und grünem Licht |
| `Smoke` | `x?`, `y?` | Rauch über einer zu heißen Maschine |
| `ConveyorBelt` | `machines`, `hotMachineIds`, `isCurrent`, `registerDraw` | Förderband: Rollen, ein Abschnitt (`BeltSection`) und ein Tor (`BeltGate`) pro Maschine |
| `BeltSection` | `machineId`, `index`, `registerDraw` | Ein Abschnitt mit Werkstücken, bewegt sich so schnell, wie seine Maschine arbeitet |
| `BeltItem` | `stage` | Werkstück, sieht nach jeder Maschine anders aus |
| `BeltGate` | – | Tor vor einer Maschine mit drei kleinen Lampen für den Zustand |
| `MachinePlate` | `machine`, `isHot`, `isCurrent`, `isSelected`, `onSelect` | Schild als Button: Name, Status, Temperatur, Balken bis zur Grenze |

## Gewählte Maschine (`components/machine-detail/`)

| Komponente | Props | Aufgabe |
|---|---|---|
| `MachineDetail` | `machine`, `position`, `isHot`, `isCurrent`, `now`, `oee`, `period`, `onPeriodChange`, `pictureRef` | Überschrift, Status, Zeitraum und Anordnung |
| `MachineCloseUp` | `machine`, `position`, `now`, `pictureRef` | Nahaufnahme über SVG `<use>`, Temperatur, Geschwindigkeit, letzte Aktualisierung |
| `OeeSection` | `machineId`, `oee`, `periodLabel` | OEE, drei Faktoren als Balken, Datenbasis; auch „lädt …“, „nicht verfügbar“, „Keine Daten im Zeitraum“ |
| `OeeFactor` | `label`, `share` | Ein Faktor als Balken und Zahl (`null` = „–“) |

## Alarme (`components/alarms/`)

| Komponente | Props | Aufgabe |
|---|---|---|
| `OpenAlarms` | `alarms`, `machineNames`, `now`, `onAcknowledge` | Abschnitt „Offene Alarme“ mit Lade-, Fehler- und Leerzustand |
| `OpenAlarmCard` | `alarm`, `machineName`, `now`, `onAcknowledge` | Ein offener Alarm mit Status, Hinweis und Quittieren-Button |
| `EscalationSteps` | `alarm`, `now` | Die drei Stufen und die Zeit bis zur nächsten |
| `AlarmList` | `changeCount`, `machineNames`, `now` | Abschnitt „Alarmliste“ mit Filtern, Tabelle, Seiten, Lade-, Fehler- und Leerzustand |
| `AlarmFilterBar` | `filters`, `machineNames`, `onChange`, `onReset` | Suche (wartet 400 ms), Maschine, Stufe, Status, Zeitraum und „Zurücksetzen“ |
| `AlarmTable` | `alarms`, `machineNames`, `now` | Tabelle mit einer Seite Alarme |
| `AlarmRow` | `alarm`, `machineName`, `now` | Eine Zeile der Tabelle, öffnet auf Klick den Verlauf darunter |
| `AlarmHistory` | `alarm`, `now` | Lädt die wichtigen Ereignisse. Wiederholungen stehen in einer Zeile („299-mal wieder zu heiß geworden“) |
| `AlarmRepeats` | `alarm`, `now` | Die einzelnen Wiederholungen, seitenweise, neueste zuerst |

## Allgemeine Bausteine (`components/ui/`)

| Komponente | Props | Aufgabe |
|---|---|---|
| `Button` | `children`, `onClick`, `isDisabled?`, `label?` | Einfacher Button mit Rand |
| `TextField` | `label`, `value`, `onChange`, `type?`, `placeholder?`, `maxLength?`, `min?`, `max?` | Eingabefeld für Text oder Datum |
| `SelectField<T>` | `label`, `value`, `options`, `onChange` | Auswahlliste, `T` sind die erlaubten Werte |
| `Pagination` | `label`, `page`, `pageSize`, `total`, `onChange` | „Zurück“, „Seite 2 von 5“, „Weiter“; bei nur einer Seite nichts |
| `Disclosure` | `label`, `children` | Aufklappen. Der Inhalt entsteht erst beim Öffnen und lädt erst dann |
| `LoadError` | `text`, `onRetry` | Meldung mit „Erneut versuchen“ |

## Diagramme (`components/charts/`)

| Komponente / Datei | Props | Aufgabe |
|---|---|---|
| `HistoryCharts` | `machineId`, `maxTemperature`, `idealRatePerMin`, `minutes` | Lädt die Minutenwerte, zeigt Lade-/Leerzustand; mit `memo` |
| `TemperatureChart` | `points`, `range`, `maxTemperature` | Ø- und Max-Temperatur mit Alarmgrenze |
| `SpeedChart` | `points`, `range`, `idealRatePerMin` | Ø-Geschwindigkeit mit Idealrate |
| `ChartLegend` | `entries` | Legende: kurze Linie in der Farbe, Text in Textfarbe |
| `MetricsTable` | `points`, `now` | Dieselben Werte als Tabelle (Screenreader, genaue Zahlen) |
| `chart-style.ts` | – | Höhe und gemeinsame Einstellungen beider Diagramme (Achsen, Linien, Tooltip) |

Eine Auswahlliste für die Maschine gibt es nicht mehr: Man wählt sie in der Halle.

## Hooks

| Hook | Rückgabe | Aufgabe |
|---|---|---|
| `useLiveData()` | Maschinen, Verbindung, Alarme, `retry()`, `acknowledge(id)` | REST beim Start und nach jedem Verbinden, Socket.IO-Events, Aufwachen des Backends, neuer Versuch für die Alarme nach 5 s, Pause im Hintergrund-Tab |
| `useAlarmView()` (in `hooks/`) | Filter, Seite, `setFilters()`, `setPage()`, `reset()` | Die Adresse der Seite ist der einzige Ort für Filter und Seite |
| `useAlarmPage(view, changeCount, setPage)` (in `hooks/`) | `Loaded<Page<Alarm>>` | Lädt eine Seite der Alarmliste, nach Live-Änderungen dieselbe Seite neu. Gibt es die Seite nicht mehr, geht es zur letzten |
| `useLoaded(load, version)` (in `hooks/`) | `Loaded<T>` | Gemeinsame Logik für Daten auf Abruf: alte Daten bleiben beim Laden sichtbar, späte Antworten werden ignoriert |
| `useOee(minutes)` | OEE aller Maschinen | Jede Minute neu |
| `usePeriodicLoad(key, load)` | `PeriodicResult<T>` | Gemeinsame Logik: sofort laden, alle 60 s neu, nach Fehler nach 10 s, nicht im Hintergrund |
| `useIsCurrent(newestUpdate)` (neu, in `hooks/`) | `boolean` | `false`, wenn 10 s lang keine neuen Werte kamen, zum Beispiel weil nur der Simulator steht |
| `useMachineAnimation(machines, isCurrent, hallRef, closeUp)` (neu, in `hooks/`) | `registerDraw` | **Eine** Schleife mit `requestAnimationFrame` für die ganze Halle |

### So arbeitet `useMachineAnimation`

1. Jede Zeichnung meldet beim Start mit `registerDraw` eine Funktion an, die ein Bild zeichnet.
   Eine Maschine kann mehrere Zeichnungen antreiben: sich selbst und ihren Abschnitt vom Förderband.
2. Die Schleife merkt sich pro Zeichnung einen Fortschritt von 0 bis 1 und eine weiche
   Geschwindigkeit. Neue Live-Daten ändern nur die Zielgeschwindigkeit.
3. In jedem Bild ruft sie die angemeldeten Funktionen auf. Diese ändern die SVG-Elemente direkt
   über Refs, ohne `setState`. Sonst würde React 60-mal pro Sekunde neu rendern.
4. Ohne aktuelle Daten ist die Zielgeschwindigkeit 0, die Maschine bremst und steht dann still.
5. Die Schleife hält an, wenn Halle und Nahaufnahme nicht sichtbar sind oder der Tab im
   Hintergrund ist.

## Reine Funktionen (`lib/`, mit Tests)

| Datei | Inhalt |
|---|---|
| `load-state.ts` | Zustand der Seite beim Laden: `LoadState`, Wechsel zu „Backend startet …“, welcher Verbindungsstatus im Kopf steht |
| `wake-up.ts` | Zeiten für das Aufwachen des Backends (3 s, 5 s, 2 min) und die Regel, wie lange gewartet wird |
| `retry-timer.ts` | Timer für „später erneut versuchen“, der immer nur einmal wartet |
| `hall.ts` | Platzhalter für die wartende Halle, Schlagzeile, Teile pro Minute, Text und Farbe zum Zustand einer Maschine, Länge des Temperaturbalkens, Geschwindigkeit und CSS-Klassen der Zeichnung |
| `alarms.ts` | Live-Änderungen und REST-Antwort der offenen Alarme zusammenführen, Texte zu Stufe, Status, Verlauf und Hinweis, Zeit bis zur nächsten Stufe (`getEscalationProgress`) |
| `alarm-filters.ts` | Filter der Alarmliste: aus der Adresse lesen, in die Adresse und in die Anfrage an das Backend schreiben |
| `pagination.ts` | Anzahl der Seiten |
| `security-headers.ts` | Sicherheits-Header für `next.config.ts` |
| `chart-data.ts` | Diagrammpunkte mit Lücken, Zeitraum, runde Werte für beide Achsen |
| `robot-arm.ts` | Winkel der beiden Armgelenke zu einem Zielpunkt, Ablauf des Montageroboters (Arm, Greifer, sichtbare Kappen) |
| `motion.ts` | Helfer für Bewegung: überblenden, weich anfahren, `advanceMotion()` (ein Schritt der Animation), Flugbahn der Späne |

## Restliches Refactoring (nicht Teil des Redesigns)

- Weitere Bausteine in `components/ui/`: `Notice`, `MessageBox` (siehe [AUDIT.md](AUDIT.md), I12 bis I16).
- Vorhandene Hooks nach `hooks/` und Typen nach `types/` verschieben (I3, I10).
- `loadMachines()` aus `useLiveData` nach `lib/` herauslösen (`withLoadResult()` liegt schon dort).
