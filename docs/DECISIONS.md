> **DRAFT – to be rewritten by Blagoj**

# Entscheidungen

Kurzfassung: warum diese Technik und dieses Hosting. Die ausführliche Begründung jeder
Designentscheidung (Minutenwerte, Idempotenz, Hysterese, Transaktionen, OEE …) steht in
[HANDOVER.md](HANDOVER.md), Abschnitt 3.

## Technik

| Wahl | Warum | Alternative, die es nicht wurde |
|---|---|---|
| **TypeScript** überall | Eine Sprache für alle Teile; Fehler fallen schon beim Schreiben auf | JavaScript ohne Typen |
| **Monorepo ohne gemeinsames Paket** | Alles in einem Repository, jedes Teilprojekt startet allein. Die API-Typen sind bewusst kopiert | Gemeinsames `types`-Paket (mehr Aufbau, schwerer zu erklären) |
| **NestJS** (Backend) | Feste Struktur (Module, Controller, Services), Validierung mit DTOs, Guards, Zeitpläne, WebSockets eingebaut | Express allein (alles selbst bauen) |
| **TypeORM**, Tabellen aus SQL-Dateien | Entities als TypeScript-Klassen, Transaktionen und Zeilensperren; das Schema bleibt in lesbarem SQL (`synchronize: false`) | Tabellen automatisch von TypeORM anlegen lassen |
| **PostgreSQL** | Transaktionen, Unique-Index mit Bedingung (`uq_open_alarm`), `ON CONFLICT DO NOTHING` | Eine Dokumenten-Datenbank |
| **Socket.IO** | Live-Daten ohne Neuladen, verbindet sich selbst neu | Alle paar Sekunden per REST abfragen |
| **REST für den Anfangszustand** | Nach einem Abbruch kann das Dashboard alles nachladen | Nur Socket.IO (verpasste Events wären weg) |
| **Next.js + React** (Frontend) | Verbreitet, Komponenten, einfaches Deployment auf Vercel | Reines React mit Vite |
| **Tailwind CSS** | Stile direkt an der Komponente, einheitliche Abstände und Farben | Eigene CSS-Dateien |
| **Recharts** | Liniendiagramme mit wenig Code, Lücken darstellbar | Chart.js, D3 |
| **Vitest** | Schnell, funktioniert mit ES-Modulen und TypeScript ohne Umwege | Jest |
| **oxlint** | Sehr schnell, prüft auch nicht abgewartete Promises und Hook-Regeln | ESLint |

## Hosting (kostenlos, ohne Kreditkarte)

| Teil | Anbieter | Warum |
|---|---|---|
| Dashboard | **Vercel Hobby** | Next.js direkt aus GitHub, eigene Domain mit HTTPS |
| Backend + Simulator | **Render Free**, ein Dienst | Ohne Karte, WebSockets, eigene Domain. 750 h/Monat reichen für genau einen Dienst, deshalb beide in einem (`deploy/render-start.mjs`) |
| Datenbank | **Supabase Free** | PostgreSQL mit SSL; Session Pooler (Port 5432) funktioniert über IPv4 |
| Wachhalten | **UptimeRobot** und **GitHub Actions** (`keep-alive.yml`) | Beide rufen alle 5 min `/api/health` auf, damit Render nicht einschläft. Fällt einer aus, bleibt der andere |

Verworfen:

- **Hetzner-VPS:** kostet Geld. Die Dateien liegen als Alternative in `deploy/vps/`.
- **Render Starter:** kostet Geld.
- **Oracle Always Free:** nimmt Instanzen mit wenig CPU-Last zurück.
- **cron-job.org:** bricht nach 30 s ab, das Aufwachen dauert länger.

Geändert am 2026-12-24: **GitHub Actions als zweiter Wecker** war zuerst verworfen. Die
Nutzungsbedingungen erlauben Actions auf GitHub-Servern nur für Entwicklung, Test, Deployment und
Veröffentlichung des Projekts. Der Workflow prüft die eigene Live-Version, das reine Wachhalten ist
aber ein Grenzfall. Beanstandet GitHub das, wird `keep-alive.yml` abgeschaltet, UptimeRobot reicht.

## Sicherheit

- Telemetrie nur mit API-Key (`x-api-key`), verglichen mit `timingSafeEqual`.
- CORS und eine eigene Prüfung des `Origin`-Headers (REST-Quittieren und Socket.IO): nur das
  Dashboard darf im Browser zugreifen. Das ersetzt keine Anmeldung.
- Datenbank mit SSL und geprüftem Zertifikat. RLS ist an, ohne Policies: Die öffentliche
  Supabase-API kommt nicht an die Daten.
- Geheimnisse nur in `.env` bzw. in den Umgebungsvariablen der Plattform.
