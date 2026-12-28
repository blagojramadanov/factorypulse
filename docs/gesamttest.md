# Gesamttest mit echten Daten

Diese Checkliste prüft das Zusammenspiel von Simulator, Backend, Datenbank (Supabase) und Dashboard. Die automatischen Tests prüfen nur die Logik der einzelnen Teile, siehe Abschnitt „Tests“ in der [README](../README.md).

**Durchgeführt am:** ____________ · **Ergebnis:** ____________

Vorbereitung: `.env`-Dateien wie in der README beschrieben, `OVERHEAT_MACHINE` in `simulator/.env` zunächst **leer**.

## 1. Start

| | Schritt | Erwartetes Ergebnis |
|---|---|---|
| [ ] | Backend starten (`npm run start:dev`) | <http://localhost:3001/api/health> zeigt `{"status":"ok","database":"connected"}` |
| [ ] | Dashboard starten (`npm run dev`), <http://localhost:3000> öffnen, **noch ohne Simulator** | „Live verbunden“ (grün), fünf Maschinenschilder mit „Keine Daten“ bzw. „Keine aktuellen Daten“, die Halle steht still, keine Fehlermeldung |
| [ ] | Simulator starten (`npm start`) | Schilder zeigen nach wenigen Sekunden Live-Werte, die sich jede Sekunde ändern. Maschinen und Förderband in der Halle bewegen sich (außer bei „weniger Bewegung“ im Gerät) |

## 2. Kennzahlen und Verlauf

| | Schritt | Erwartetes Ergebnis |
|---|---|---|
| [ ] | 2–3 Minuten warten | Diagramm zeigt neue Minutenpunkte, OEE-Werte erscheinen, „Datenbasis“ wächst |
| [ ] | Zeitraum 1 h / 8 h / 24 h umschalten | OEE, Datenbasis und Diagramme passen sich an |
| [ ] | Eine OEE mit <http://localhost:3001/api/oee?minutes=60> vergleichen | Gleiche Werte (API liefert Anteile: `0.8` = 80 %) |
| [ ] | Andere Maschine in der Halle oder auf ihrem Schild anklicken | Nahaufnahme, Werte, OEE und Diagramme wechseln. Die gestrichelte Grenzlinie entspricht der „Grenze“ unter der Nahaufnahme |
| [ ] | „Werte als Tabelle anzeigen“ öffnen | Werte stimmen mit dem Tooltip im Diagramm überein |

## 3. Alarm-Ablauf

| | Schritt | Erwartetes Ergebnis |
|---|---|---|
| [ ] | `OVERHEAT_MACHINE=M-01` eintragen, Simulator neu starten | Nach ca. 30 s: Alarm unter „Offene Alarme“, „Zu heiß, nicht quittiert“, Stufe 1; Schild der CNC-Fräse mit „zu heiß“, Rauch und rotes Licht in der Halle |
| [ ] | 2 Minuten warten, **ohne** Neuladen | Stufe 2 – Schichtleiter, Verlauf enthält „Eskaliert“ |
| [ ] | **Backend neu starten**, während der Alarm offen ist | Dashboard: kurz rot, dann grün; Alarm ist weiter da; Eskalation läuft zum gespeicherten Zeitpunkt weiter (Stufe 3) |
| [ ] | „Quittieren“ klicken | „Quittiert – wartet auf Abkühlung.“, keine weitere Stufe |
| [ ] | Nochmals quittieren: `curl.exe -X POST -H "Origin: http://localhost:3000" http://localhost:3001/api/alarms/<id>/acknowledge` (ID aus <http://localhost:3001/api/alarms/open>) | Antwort `200`, aber kein zweiter „Quittiert“-Eintrag im Verlauf (idempotent). Ohne `-H …`: `403` |
| [ ] | `OVERHEAT_MACHINE` leeren, Simulator neu starten, abkühlen lassen | Alarm verschwindet aus „Offene Alarme“ und steht in der „Alarmliste“, Rauch und „zu heiß“ verschwinden |

## 4. Alarmliste und Schutz

| | Schritt | Erwartetes Ergebnis |
|---|---|---|
| [ ] | Nach „Fräse“ suchen, dazu eine Stufe wählen, Seite neu laden | Nur passende Alarme, Filter stehen in der Adresse und sind nach dem Neuladen noch da |
| [ ] | Nach „xyz“ suchen, dann „Zurücksetzen“ | „Kein Alarm passt zu diesen Filtern …“, danach wieder alle geschlossenen Alarme |
| [ ] | Seite 2 öffnen und warten, bis sich ein Alarm live ändert | Seite 2 und die Filter bleiben |
| [ ] | Beim offenen Alarm „Verlauf“ und dann „…-mal wieder zu heiß geworden“ öffnen | Erst die wichtigen Ereignisse, dann die einzelnen Wiederholungen mit Seiten |
| [ ] | Den `curl.exe`-Befehl zum Quittieren 11-mal in einer Minute ausführen | Der 11. Aufruf ergibt `429`, der Simulator sendet weiter |

## 5. Ausfälle

| | Schritt | Erwartetes Ergebnis |
|---|---|---|
| [ ] | Backend stoppen, während das Dashboard offen ist | „Keine Live-Verbindung – neuer Versuch läuft“ (rot), letzte Werte bleiben sichtbar |
| [ ] | Backend wieder starten | Nach einigen Sekunden grün, Daten und Alarme werden neu geladen |
| [ ] | Simulator für 3–4 Minuten stoppen, dann wieder starten | Im Diagramm entsteht nach 1–2 Minuten eine Lücke (Linie bricht ab), „Aktualisiert“ unter der Nahaufnahme bleibt stehen, nach 10 Sekunden steht dort „Keine aktuellen Daten“ |
| [ ] | Backend unter Windows mit `Strg + C` beenden | In Supabase (`machine_metrics`) gibt es für jede Maschine eine letzte Zeile mit weniger als 60 Sekunden: die laufende Minute wurde beim Herunterfahren gespeichert |
| [ ] | Backend stoppen, Dashboard neu laden | „Backend startet …“ nach höchstens 3 Sekunden, leere Halle ohne Lampen, im Kopf „Verbinde …“; Backend innerhalb von 2 Minuten starten → Daten erscheinen von selbst. Bleibt es länger aus: roter Fehler mit „Erneut versuchen“ und „Keine Live-Verbindung“ im Kopf |
| [ ] | Dashboard-Tab über eine Minute in den Hintergrund legen, dann zurückkehren | Kurz „Verbinde …“, dann „Live verbunden“; Werte und Alarme sind aktuell |

## Notizen

Was nicht wie erwartet funktioniert hat:

-
