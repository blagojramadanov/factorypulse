# Sicherheit

FactoryPulse ist ein Lern- und Demo-Projekt mit simulierten Daten. Es gibt keine Benutzerkonten und
keine personenbezogenen Daten in der Datenbank. Dieses Dokument beschreibt, was geschützt ist, wie,
und was bewusst **nicht** geschützt ist.

## Eine Schwachstelle melden

Bitte ein [Issue auf GitHub](https://github.com/blagojramadanov/factorypulse/issues) anlegen und
darin nur schreiben, dass es um die Sicherheit geht, **ohne** Einzelheiten. Den Rest klären wir dann
nicht öffentlich. Unterstützt wird nur die aktuelle Version auf `main`.

## Schutzmaßnahmen

| Gefahr | Schutz | Wo im Code |
|---|---|---|
| Fremde senden falsche Messwerte | API-Schlüssel im Header `x-api-key`, verglichen mit `timingSafeEqual` | `backend/src/telemetry/api-key.guard.ts` |
| Andere Websites ändern Daten über den Browser eines Besuchers | Quittieren nur mit dem `Origin` des Dashboards. Fehlt er, lehnt das Backend ab (403) | `backend/src/config/origin.guard.ts` |
| Zu viele Anfragen | Pro IP-Adresse und Endpunkt 120 Anfragen pro Minute, beim Quittieren 10. Danach `429` | `backend/src/rate-limit/` |
| Sehr große Antworten | Listen nur seitenweise, höchstens 50 Einträge | `backend/src/config/page.ts` |
| Ungültige Eingaben, SQL-Injection | Jedes Feld wird mit einem DTO geprüft. Werte gehen nur als Parameter an die Datenbank | `*.dto.ts`, `alarm-queries.service.ts` |
| Fremde Skripte oder Einbettung des Dashboards | Content-Security-Policy und weitere Header | `frontend/src/lib/security-headers.ts`, `helmet` in `backend/src/config/setup-app.ts` |
| Mitlesen der Datenbankverbindung | SSL mit geprüftem Zertifikat | `backend/src/config/database.ts` |
| Zugriff über die öffentliche Supabase-API | Row Level Security ohne Policies | `backend/database/schema.sql` |
| Unsichere Pakete | `npm audit` bei jedem Pull Request, wöchentliche Updates mit Dependabot | `.github/` |

## Rate-Limit im Detail

- **Der Simulator wird nie blockiert:** Anfragen mit dem richtigen API-Schlüssel zählen nicht.
  Anfragen mit einem falschen Schlüssel zählen, damit niemand viele Schlüssel ausprobieren kann.
- **IP-Adresse hinter einem Proxy:** Ohne weitere Einstellung sähe das Backend nur die Adresse des
  Proxys, und alle Besucher teilten sich ein Limit. `CLIENT_IP_HEADER` nennt deshalb den Header mit
  der echten Adresse. Auf Render ist das `cf-connecting-ip`, das Cloudflare selbst setzt. Der erste
  Wert in `X-Forwarded-For` wäre dort nicht sicher, weil ein Besucher ihn mitschicken kann.
- Die Zähler liegen im Speicher und beginnen nach einem Neustart bei null. Für einen einzelnen
  Prozess reicht das.
- Das Limit gilt für die REST-API, nicht für die Socket.IO-Verbindung.

## Bekannte Grenzen

- **Keine Anmeldung.** Jeder Besucher darf Alarme quittieren, das gehört zur öffentlichen Demo. Ein
  Programm außerhalb des Browsers kann den `Origin`-Header fälschen. Herkunftsprüfung und Limit
  machen Missbrauch schwerer, ersetzen aber keine Anmeldung.
- **`'unsafe-inline'` für Skripte:** Next.js schreibt kleine Skripte in die Seite. Strenger ginge es
  mit einem Zufallswert (Nonce) pro Anfrage, dann könnte Vercel die Seite aber nicht mehr als fertige
  Datei ausliefern. Das Dashboard zeigt keine Texte an, die Besucher speichern können.
- **HTTPS** übernehmen Vercel und Render. Das Backend sendet deshalb keinen eigenen HSTS-Header.
- `npm audit` stoppt einen Pull Request erst ab der Stufe „high“.

## Geheimnisse

Geheimnisse stehen nur in lokalen `.env`-Dateien (von Git ignoriert) oder in den
Umgebungsvariablen der Hosting-Plattform. Werte mit `NEXT_PUBLIC_` sind für alle sichtbar und nie
geheim. Fehlermeldungen und Logs nennen nur den Namen einer Einstellung, nicht ihren Wert.
