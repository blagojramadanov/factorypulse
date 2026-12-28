> **DRAFT – to be rewritten by Blagoj**

# Design

Aussehen des Dashboards. Vorlage für Aussehen und Bewegung ist der Prototyp
[design/factorypulse-redesign.html](design/factorypulse-redesign.html), die Aufgabe steht in
[design/REDESIGN.md](design/REDESIGN.md). Grundregeln:

- **Jeder Zustand als Text und Farbe**, nie nur als Farbe (Farbenblindheit).
- **Rot nur für Probleme**, die Aufmerksamkeit brauchen. Keine Ampelfarben für die OEE, weil
  „gut“ von Maschine und Branche abhängt.
- **Zahlen springen nicht:** immer eine Nachkommastelle (`62,3 °C`) und `tabular-nums`.
- **Hell und dunkel** folgen der Einstellung des Geräts (`prefers-color-scheme`). Es gibt keinen
  Umschalter.

## Farben

Die Farben sind CSS-Variablen in `globals.css`. `@theme inline` macht daraus Tailwind-Klassen,
zum Beispiel `bg-hall` oder `text-mute`. Komponenten benutzen nur diese Namen, keine
Tailwind-Palette (`slate-500`). So passt sich jede Komponente von selbst an den Dark Mode an.

| Token | Hell | Dunkel | Verwendet für |
|---|---|---|---|
| `bg` | `#ffffff` | `#0d2b33` | Seite |
| `ink` | `#0f2f38` | `#eaf2f2` | Text, gewählter Button |
| `mute` | `#4d676e` | `#a5bdc2` | Nebentext, Idealrate im Diagramm |
| `line` | `#d5dfe0` | `#285059` | Linien und Ränder |
| `soft` | `#eef3f2` | `#143a44` | Alarmkarte, Hintergrund der Balken |
| `hall` | `#11414d` | `#08222a` | Kopfzeile und Hallenwand |
| `floor` | `#0c323c` | `#061a20` | Hallenboden und Maschinenschilder |
| `ok` | `#157a4a` | `#58d295` | „Behoben“ |
| `warn` | `#8a5a00` | `#ffc83d` | Hinweise, „Backend startet …“ |
| `bad` | `#c22222` | `#ff8578` | Alarmgrenze, „Zu heiß“ |
| `curve` | `#0b7a86` | `#54cbd4` | Durchschnittslinie, OEE-Balken |
| `max` | `#c4560a` | `#ff9a55` | Maximumlinie |
| `ack` / `on-ack` | `#c22222` / `#ffffff` | `#ffb0a7` / `#3a0c08` | Button „Quittieren“ und sein Text |

### Auf dunklem Grund (Kopfzeile, Halle, Schilder, Nahaufnahme)

`hall` und `floor` sind auch im hellen Modus dunkel. Die hellen Werte von `ink`, `warn` und `bad`
wären dort nicht lesbar (Kontrast unter 2,5 : 1). Deshalb gelten hier in beiden Modi diese Farben:

| Zweck | Farbe |
|---|---|
| Text | `#eaf4f4` |
| Nebentext | `#a9c6cb` |
| Verbindung: verbunden / Warnung / Fehler | `#58d295` / `#ffc83d` / `#ff8578` |

### Statuspunkte (immer mit Text daneben)

| Status | Farbe |
|---|---|
| Läuft | `#2fb673` |
| Leerlauf | `#f0ae12` |
| Störung, zu heiß | `#ef4a3c` |
| Keine Daten | `#8aa3a8` |

Kommen 10 Sekunden lang keine neuen Werte oder ist die Verbindung weg, steht überall „Keine
aktuellen Daten“ mit grauem Punkt. Die letzte Temperatur bleibt stehen.

### Maschinen

Die Farben der Zeichnungen (Lack, Stahl, Signallampen) kommen aus dem Prototyp und sind in beiden
Modi gleich. Sie stehen als CSS-Klassen in `globals.css`, weil sie auch in der Kopie der
Nahaufnahme (`<use>`) wirken müssen.

## Diagramme

| Linie | Token |
|---|---|
| Durchschnitt | `curve`, darunter eine leichte Fläche (10 %) |
| Maximum | `max` |
| Alarmgrenze | `bad`, gestrichelt |
| Idealrate | `mute`, gestrichelt |
| Raster | `line`, nur waagerecht |

Beide Diagramme sind 240 px hoch. Linien 2 px, keine Punkte, keine Animation. Legende und Tooltip in Textfarbe, nicht in
Linienfarbe. Fehlende Minuten bleiben als Lücke sichtbar. Alle Werte gibt es auch als Tabelle.

## Typografie

Überschriften und Zahlen: **Barlow Semi Condensed** 600. Text: **Barlow** 400/500/600. Beide lädt
`next/font/google` beim Build, der Browser fragt nicht bei Google an. Sprache der Seite: `lang="de"`.

| Element | Größe |
|---|---|
| Schlagzeile (`h1`) | 32 bis 50 px, je nach Breite |
| Abschnittstitel (`h2`) | 32 px |
| Alarmtitel, Diagrammtitel (`h3`) | 20 bis 21 px |
| OEE | 54 px |
| Temperatur, Geschwindigkeit in der Nahaufnahme | 34 px |
| Temperatur auf dem Schild | 28 px |
| Fließtext | 16 px |
| Kleinste Schrift | 13 px |

## Abstände und Layout

| Was | Wert |
|---|---|
| Inhalt | höchstens 1360 px breit, Rand 24 px (bis 600 px Breite: 16 px) |
| Halle | volle Breite, höchstens 1700 px |
| Zwischen Abschnitten | 56 px |
| Radien | Nahaufnahme 14 px, Alarmkarte 12 px, Buttons 8 px |
| Höhe der Buttons | mindestens 44 px, damit man sie mit dem Finger trifft |

| Bildschirmbreite | Was sich ändert |
|---|---|
| unter 1080 px | Halle und Schilder scrollen zusammen seitwärts, die Seite selbst nicht |
| bis 900 px | Nahaufnahme und Diagramme untereinander, Alarmkarte einspaltig |
| unter 720 px | In der Alarmliste stehen Zeit und Status unter dem Maschinennamen, die Filter in zwei Spalten |
| bis 600 px | Verbindungsstatus in eigener Zeile unter Logo und Uhr, Eskalationsstufen untereinander, kompakte Tabelle |

Die drei OEE-Balken richten sich nach der Breite ihrer Spalte und nicht nach dem Bildschirm
(`@container`): Ist sie schmaler als 480 px, stehen sie unter der OEE-Zahl.

## Eingabefelder und Listen

- Felder und Buttons sind 44 px hoch, mit Rand in `line` und Radius 8 px. Die Bezeichnung steht
  immer sichtbar über dem Feld (15 px, `mute`), ein Platzhalter allein reicht nicht.
- Beim Laden einer anderen Seite bleiben die alten Zeilen sichtbar, aber blasser (60 %).
- Leere Liste: ein Satz, der sagt, was man tun kann („Filter ändern oder zurücksetzen“).

## Bewegung

- Bewegung zeigt Daten: Eine Maschine bewegt sich so schnell wie `live.speed / idealRatePerMin`.
- Leerlauf und Störung bremsen weich ab. Ohne Daten oder ohne Verbindung steht die Halle still.
- Bei `prefers-reduced-motion: reduce` gibt es nur ein stehendes Bild.

## Barrierefreiheit

- Alles ist mit der Tastatur bedienbar. Maschinen wählt man dort über die Schilder (echte Buttons
  mit `aria-pressed`), die Zeichnung ist nur ein zusätzlicher Weg für die Maus.
- Der Fokus ist immer sichtbar (3 px Rand): `ink` auf hellem Grund, Gelb `#ffc83d` in der Halle.
  Gelb auf Weiß wäre kaum zu sehen (Kontrast 1,55 : 1).
- `role="status"` für Zustände, die sich ändern (Verbindung, „Backend startet“), `role="alert"`
  für Fehler.
- Überschriften ohne Sprünge: `h1` (Schlagzeile) → `h2` (Abschnitte) → `h3`.
