> **DRAFT – to be rewritten by Blagoj**

# Design

Ruhig, gut lesbar, für einen Bildschirm in der Werkhalle gedacht. Tailwind CSS 4 mit der
Standardpalette, kein eigenes Theme, kein Dark Mode. Grundregeln:

- **Jeder Zustand als Text und Farbe**, nie nur als Farbe (Farbenblindheit).
- **Rot nur für Probleme**, die Aufmerksamkeit brauchen. Keine Ampelfarben für die OEE, weil
  „gut“ von Maschine und Branche abhängt.
- **Zahlen springen nicht:** immer eine Nachkommastelle (`62,3 °C`), `tabular-nums` in Tabellen.

## Farben

| Zweck | Tailwind |
|---|---|
| Seitenhintergrund | `bg-slate-100` |
| Fläche (Karten, Abschnitte) | `bg-white`, Rand `border-slate-200` |
| Haupttext, Überschriften, Werte | `text-slate-900` |
| Normale Werte und Sätze | `text-slate-700` |
| Nebentext, Hinweise, Ladetexte | `text-slate-600` |
| Bezeichnungen und Metadaten (IDs, Uhrzeiten, `dt`) | `text-slate-500` |

### Statusfarben (Badge: helle Fläche + dunkle Schrift)

| Ton | Badge | Text / Rand | Verwendet für |
|---|---|---|---|
| `success` | `bg-green-100 text-green-800` | `text-green-800` | Läuft, Behoben, Live verbunden |
| `warning` | `bg-amber-100 text-amber-800` | `text-amber-800`, Rand `border-amber-300` | Leerlauf, Verbinde …, Hinweise, nur noch Quittieren fehlt |
| `danger` | `bg-red-100 text-red-800` | `text-red-800`, Rand `border-red-300` | Störung, Zu heiß, Nicht quittiert, Fehler |
| `neutral` | `bg-slate-100 text-slate-700` | `text-slate-600` | Keine Daten, Quittiert, pausiert |

Karte einer Maschine mit aktivem Alarm: `border-red-400 ring-1 ring-red-400` und Text „Alarm aktiv“.

### Diagramme (Recharts braucht Hex-Werte)

| Linie | Farbe |
|---|---|
| Durchschnitt | Blau `#257de0` |
| Maximum | Orange `#f47230` (wenig Kontrast → Legende mit Text und Tabelle) |
| Alarmgrenze | Rot `#dc3c3d`, gestrichelt |
| Idealrate | Grau `#666666`, gestrichelt |
| Raster / Achse | `#e7e7e7` / `#c2c2c2` |

Linien 2 px, keine Punkte, keine Animation, Raster nur waagerecht. Legende und Tooltip in
Textfarbe, nicht in Linienfarbe.

## Typografie

Systemschrift (Tailwind-Standard). Sprache der Seite: `lang="de"`.

| Element | Klassen |
|---|---|
| Seitentitel (`h1`) | `text-2xl font-bold text-slate-900` |
| Abschnittstitel (`h2`: Offene Alarme, Maschinen, Verlauf) | `text-lg font-semibold text-slate-900` |
| Kartentitel (`h3`: Maschinenname) | `font-semibold text-slate-900` |
| Unterüberschrift in Karten (`h4`: OEE) | `text-sm text-slate-500` |
| Fließtext in Karten und Listen | `text-sm` |
| Große Kennzahl (OEE) | `text-lg font-semibold` |
| Fußzeile, Kleingedrucktes | `text-xs text-slate-500` |

## Abstände und Layout

| Was | Wert |
|---|---|
| Seite | `mx-auto max-w-7xl p-6` |
| Zwischen Abschnitten | `space-y-6` |
| Innerhalb eines Abschnitts | `space-y-2` (Listen), `gap-3` (Kopfzeilen) |
| Kartenraster | `grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5` |
| Innenabstand Karte | `p-4` |
| Blöcke in einer Karte | `mt-4`, Trennlinie `border-t border-slate-200 pt-3` |

Karten einer Reihe sind gleich hoch (`h-full flex-col`, letzte Zeile `mt-auto`). Kopfzeilen mit
`flex flex-wrap`, damit sie auf schmalen Bildschirmen umbrechen.

## Bausteine

| Baustein | Klassen |
|---|---|
| `Card` | `rounded-lg border border-slate-200 bg-white p-4 shadow-sm` |
| `Badge` | `rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap` + Ton |
| `Button` (Hauptaktion) | `rounded-md bg-red-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60` |
| Umschalter (`PeriodSelect`) | Gruppe `rounded-md border border-slate-300`; gewählt `bg-slate-800 text-white`, sonst `bg-white text-slate-700 hover:bg-slate-100` |
| Auswahlliste | `rounded-md border border-slate-300 bg-white px-2 py-1` |
| `Notice` | `text-sm` + Textfarbe des Tons |
| `MessageBox` | `rounded-lg border p-4`; Fehler `border-red-200 bg-red-50 text-red-800`, Warnung `border-amber-200 bg-amber-50 text-amber-900` |

Radien: Karten und Kästen `rounded-lg`, Buttons und Eingaben `rounded-md`, Badges `rounded-full`.

## Barrierefreiheit

- Fokus sichtbar: Buttons und Auswahl bekommen `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600`.
- `role="status"` für Zustände, die sich ändern (Verbindung, „Backend startet“), `role="alert"` für Fehler.
- Überschriften ohne Sprünge: `h1` → `h2` (Abschnitte) → `h3` (Karten) → `h4`.
- Diagramme haben immer eine Tabellenansicht.
