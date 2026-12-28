> **DRAFT – to be rewritten by Blagoj**

# Projekt: FactoryPulse

## Was macht es?

FactoryPulse ist ein kleines Dashboard zur Produktionsüberwachung, inspiriert von Industrie 4.0.
Fünf simulierte Maschinen senden jede Sekunde Messwerte. Das Backend fasst sie zu Minutenwerten
zusammen, erkennt zu hohe Temperaturen, berechnet die OEE (Gesamtanlageneffektivität) und
schickt Änderungen live an das Dashboard.

Live: <https://factorypulse.blagojramadanov.dev>

## Für wen?

- **Schichtleitung / Maschinenbediener (gedachte Nutzer):** sehen auf einen Blick, welche
  Maschine läuft, steht oder zu heiß ist, und quittieren Alarme.
- **Ausbilder und Personaler (echte Leser):** Das Projekt ist eine Arbeitsprobe für eine
  Ausbildung als Fachinformatiker für Anwendungsentwicklung. Es zeigt, wie Frontend, Backend und
  Datenbank zusammenarbeiten, und jede Entscheidung ist begründet.

## Hauptfunktionen

| Funktion | Kurz erklärt |
|---|---|
| Produktionshalle | Gezeichnete Maschinen und Förderband bewegen sich nach den Live-Daten |
| Gewählte Maschine | Nahaufnahme mit Temperatur, Geschwindigkeit, OEE und Verlauf |
| Live-Werte | Status, Temperatur und Geschwindigkeit jeder Maschine, jede Sekunde aktuell |
| Minutenwerte | Ein Datensatz pro Maschine und Minute statt pro Sekunde (60-mal weniger Zeilen) |
| Temperaturalarme | Auslösen über der Grenze, „behoben“ erst 5 °C darunter (Hysterese) |
| Quittieren und Eskalation | Ohne Quittierung steigt die Stufe alle 2 Minuten (bis Stufe 3) |
| Alarmliste | Alle Alarme mit Filtern (Text, Maschine, Stufe, Status, Zeitraum) und Seiten |
| OEE | Verfügbarkeit × Leistung × Qualität für 1 h, 8 h oder 24 h |
| Verlauf | Diagramme für Temperatur und Geschwindigkeit, auch als Tabelle |
| Verbindungsstatus | Zeigt, ob die Live-Verbindung steht, und lädt nach einem Abbruch nach |

## Bewusste Grenzen

- Keine echten Maschinen (in einer echten Fabrik z. B. OPC UA oder MQTT).
- Keine Benutzeranmeldung: Wer die Seite öffnet, kann Alarme quittieren (höchstens 10-mal
  pro Minute, siehe [SECURITY.md](../SECURITY.md)).
- Eskalation nur in der App, keine E-Mail oder SMS.
- Kostenloses Hosting: Das Backend kann schlafen und braucht dann etwa eine Minute zum Aufwachen.
  Ein UptimeRobot-Monitor ruft alle 5 Minuten `/api/health` auf, damit das seltener passiert.

## Weiterlesen

[ARCHITECTURE.md](ARCHITECTURE.md) · [DECISIONS.md](DECISIONS.md) · [HANDOVER.md](HANDOVER.md)
