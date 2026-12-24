# Deployment (kostenlos)

So läuft FactoryPulse im Internet, ohne laufende Kosten und ohne Kreditkarte:

```text
Browser ──HTTPS──► Vercel Hobby (Dashboard)
   │
   └──HTTPS/WSS──► Render Free: ein Dienst mit Backend + Simulator ──► Supabase Free (PostgreSQL, SSL)
                        ▲
UptimeRobot + GitHub Actions ──alle 5 min /api/health (halten den Dienst wach)
```

| Teil | Anbieter | Warum |
|---|---|---|
| Dashboard | Vercel Hobby | Next.js direkt aus GitHub, kostenlos für nicht-kommerzielle Projekte |
| Backend + Simulator | Render Free | Kostenlos, ohne Karte, WebSockets und eigene Domain mit HTTPS |
| Datenbank | Supabase Free | Wie lokal |
| Wachhalten | UptimeRobot Free | Kostenlos, ohne Karte, prüft nebenbei, ob die Seite erreichbar ist |
| Wachhalten (zweiter Weg) | GitHub Actions | In öffentlichen Repositories kostenlos, liegt als Datei im Projekt |

## Grenzen des kostenlosen Plans (und wie FactoryPulse damit umgeht)

- **Schlafen:** Render legt einen kostenlosen Dienst nach 15 Minuten ohne eingehende Anfragen schlafen. Das Aufwachen dauert etwa eine Minute. UptimeRobot und ein Workflow in GitHub Actions rufen deshalb alle 5 Minuten `/api/health` auf. Fällt beides aus, zeigt das Dashboard „Backend startet …“ und lädt danach von selbst weiter. Während der Dienst schläft, läuft auch der Simulator nicht: Im Verlauf entsteht eine Lücke, die Diagramme zeigen sie ehrlich als Unterbrechung.
- **750 Stunden pro Monat:** Ein dauerhaft laufender Dienst braucht höchstens 744 Stunden (31 Tage). Deshalb laufen Backend und Simulator in **einem** Dienst ([render-start.mjs](render-start.mjs)), und im Render-Konto darf kein weiterer kostenloser Dienst dauerhaft laufen. Sind die Stunden aufgebraucht, hält Render alle kostenlosen Dienste bis zum Monatsende an.
- **5 GB ausgehende Daten pro Monat:** Ohne hinterlegte Karte hält Render bei Überschreitung alle kostenlosen Dienste bis zum Monatsende an. Ein Dashboard-Tab bekommt jede Sekunde Live-Daten, das wären bei einem Tab, der rund um die Uhr offen ist, grob 1,7 GB im Monat. Deshalb pausiert das Dashboard die Live-Verbindung, wenn der Tab eine Minute im Hintergrund ist, und lädt beim Zurückkommen alles nach.
- **Neustarts:** Render darf kostenlose Dienste jederzeit neu starten. Beim Herunterfahren bekommt das Backend `SIGTERM` und speichert die laufende Minute. Startet ein Prozess nicht oder stürzt ab, beendet `render-start.mjs` beide, und Render startet den Dienst neu.
- **Supabase** pausiert kostenlose Projekte nach einer Woche ohne Aktivität. Solange der Dienst wach ist, speichert er jede Minute Daten, das reicht.

Der API-Schlüssel verlässt den Render-Dienst nie: Der Simulator sendet an `127.0.0.1` auf demselben Server.

## 1. Supabase prüfen

Im [Supabase-Dashboard](https://supabase.com/dashboard) das Projekt öffnen. Ist es pausiert, **Restore project** klicken (kostenlos) und warten, bis es läuft.

## 2. Backend und Simulator auf Render

1. Bei [Render](https://render.com) mit GitHub anmelden.
2. **New → Web Service**, das Repository `factorypulse` auswählen (Zugriff nur auf dieses Repository geben reicht).
3. Einstellungen:

   | Feld | Wert |
   |---|---|
   | Name | `factorypulse` |
   | Region | Frankfurt (EU Central) |
   | Branch | `main` |
   | Root Directory | leer lassen |
   | Runtime / Language | Node |
   | Build Command | `cd backend && npm ci && npm run build` |
   | Start Command | `node deploy/render-start.mjs` |
   | Instance Type | **Free** |

4. **Environment Variables:**

   | Name | Wert |
   |---|---|
   | `NODE_VERSION` | `26` |
   | `DATABASE_URL` | Session Pooler von Supabase (wie in der lokalen `backend/.env`) |
   | `DATABASE_CA_PATH` | `./certs/supabase-ca.crt` |
   | `TELEMETRY_API_KEY` | **neuer** Zufallswert (Befehl im Haupt-README), nicht den lokalen wiederverwenden |
   | `FRONTEND_URL` | `https://factorypulse.blagojramadanov.dev` |

   `PORT` setzt Render selbst, `HOST` bleibt leer. Der Simulator braucht keine eigenen Variablen: `render-start.mjs` gibt ihm die Adresse des Backends, den API-Schlüssel liest er aus derselben Umgebung.

5. Unter **Advanced → Health Check Path**: `/api/health`.
6. **Create Web Service.** Im Log sollten nach dem Build `Backend is running` und `Backend is receiving data.` erscheinen.
7. Prüfen: `https://<dienst>.onrender.com/api/health` liefert `{"status":"ok","database":"connected"}`.

## 3. Domain für das Backend

1. In Render beim Dienst **Settings → Custom Domains → Add**: `api.factorypulse.blagojramadanov.dev`. Render zeigt das Ziel für einen CNAME-Eintrag an (`<dienst>.onrender.com`).
2. Bei Vercel unter **Domains → blagojramadanov.dev → DNS Records** einen Eintrag anlegen: Typ `CNAME`, Name `api.factorypulse`, Wert = das Ziel von Render.
3. In Render **Verify** klicken. Das HTTPS-Zertifikat erstellt Render selbst.

## 4. Dashboard auf Vercel

1. **Add New → Project**, das Repository `factorypulse` importieren.
2. **Root Directory:** `frontend`. Framework und Build-Befehl erkennt Vercel selbst.
3. **Environment Variable:** `NEXT_PUBLIC_BACKEND_URL=https://api.factorypulse.blagojramadanov.dev`, dann **Deploy**. Der Wert wird beim Build eingebaut, nach einer Änderung also neu deployen.
4. Im Projekt **Settings → Domains → Add**: `factorypulse.blagojramadanov.dev`. Da die Domain bei Vercel liegt, legt Vercel den DNS-Eintrag selbst an.

`FRONTEND_URL` auf Render muss genau diese Adresse sein, sonst blockieren CORS und die Herkunftsprüfung das Dashboard.

## 5. Wachhalten

### UptimeRobot

1. Bei [UptimeRobot](https://uptimerobot.com) ein kostenloses Konto anlegen.
2. **New Monitor:** Typ **HTTP(s)**, URL `https://api.factorypulse.blagojramadanov.dev/api/health`, Intervall **5 Minuten**, E-Mail-Benachrichtigung an.

### GitHub Actions

Der Workflow [keep-alive.yml](../.github/workflows/keep-alive.yml) fragt dieselbe Adresse alle 5 Minuten ab. Er wartet bis zu 2 Minuten auf das Aufwachen und schlägt fehl, wenn die Antwort nicht HTTP 200 ist. Er braucht keine Zugangsdaten. Von Hand starten: auf GitHub **Actions → Keep backend alive → Run workflow**.

Allein reicht er nicht:

- **Verspätung:** GitHub kann geplante Läufe verzögern oder ganz auslassen, wenn viel los ist. Dauert die Pause länger als 15 Minuten, schläft der Dienst trotzdem ein.
- **Abschaltung:** In einem öffentlichen Repository schaltet GitHub geplante Workflows nach 60 Tagen ohne Aktivität ab. Dann unter **Actions → Keep backend alive** auf **Enable workflow** klicken.
- **Nutzungsbedingungen:** Reines Wachhalten ist ein Grenzfall, siehe [docs/DECISIONS.md](../docs/DECISIONS.md).

## 6. Prüfen

- `https://factorypulse.blagojramadanov.dev` zeigt Live-Daten und „Live verbunden“.
- Danach die Checkliste [docs/gesamttest.md](../docs/gesamttest.md) mit der Live-Version durchgehen. Statt `Strg + C` im Render-Dashboard **Manual Deploy → Restart service** nutzen.

## Aktualisieren

Render und Vercel bauen nach jedem Push auf `main` automatisch neu. Wird `NEXT_PUBLIC_BACKEND_URL` geändert, auf Vercel neu deployen.

## Alternative

Ein eigener Server (zum Beispiel bei Hetzner, kostenpflichtig) ist in [deploy/vps/](vps/README.md) beschrieben.
