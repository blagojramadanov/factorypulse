# Alternative: Deployment auf einem eigenen Server (VPS)

> **Nicht die aktuelle Variante.** FactoryPulse läuft kostenlos auf Render (siehe [deploy/README.md](../README.md)). Diese Anleitung bleibt als Alternative, falls ein bezahlter Server (zum Beispiel bei Hetzner) genutzt werden soll. Die Dateien sind noch nicht auf einem echten Server getestet.

So würde FactoryPulse auf einem eigenen Server laufen:

```text
Browser ──HTTPS──► Vercel (Dashboard)
   │
   └──HTTPS/WSS──► VPS: Caddy ──► Backend (127.0.0.1:3001) ◄── Simulator (auf demselben Server)
                                     │
                                     └──► Supabase (PostgreSQL, SSL)
```

- **Dashboard auf Vercel:** statische Seite plus Browser-Code, kostenlos (Hobby-Plan, nicht kommerziell).
- **Backend und Simulator auf einem kleinen VPS:** Beide müssen ohne Pause laufen. Das Backend hält Socket.IO-Verbindungen und prüft alle 5 Sekunden die Eskalation, der Simulator sendet jede Sekunde Daten. Kostenlose Angebote mit Ruhezustand passen dazu nicht.
- **Nur Caddy ist von außen erreichbar.** Das Backend hört nur auf `127.0.0.1`. Der Simulator sendet direkt an `127.0.0.1:3001`, der API-Schlüssel verlässt den Server also nie.
- **`systemd`** startet Backend und Simulator beim Hochfahren und nach einem Absturz neu.

Platzhalter in dieser Anleitung: `<SERVER-IP>`, `api.example.de` (Domain des Backends), `<name>.vercel.app` (Adresse des Dashboards).

## 1. Server vorbereiten

Voraussetzung: ein VPS mit der aktuellen Ubuntu-LTS-Version und einem SSH-Schlüssel (beim Anlegen des Servers hinterlegen).

```bash
ssh root@<SERVER-IP>
apt update && apt upgrade -y

# Firewall: nur SSH, HTTP (für das Zertifikat) und HTTPS erlauben
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

Danach in `/etc/ssh/sshd_config` die Anmeldung per Passwort abschalten (`PasswordAuthentication no`) und `systemctl restart ssh` ausführen. **Vorher** in einem zweiten Terminal prüfen, dass die Anmeldung mit dem Schlüssel funktioniert.

## 2. Node.js 26 installieren

Node.js über die Paketquelle von [NodeSource](https://github.com/nodesource/distributions) installieren (Anleitung dort für Version 26 befolgen) und prüfen:

```bash
node -v   # v26.x
which node   # /usr/bin/node (so steht es in den systemd-Dateien)
```

## 3. Benutzer und Code

Backend und Simulator laufen unter einem eigenen Benutzer ohne Anmeldung und ohne Admin-Rechte.

```bash
useradd --system --create-home --home-dir /opt/factorypulse --shell /usr/sbin/nologin factorypulse
sudo -u factorypulse git clone https://github.com/blagojramadanov/factorypulse.git /opt/factorypulse/app
```

## 4. Backend einrichten

```bash
cd /opt/factorypulse/app/backend
sudo -u factorypulse npm ci
sudo -u factorypulse npm run build
sudo -u factorypulse cp .env.example .env
sudo -u factorypulse nano .env
sudo chmod 600 .env   # nur der Benutzer factorypulse darf die Zugangsdaten lesen
```

Werte in `backend/.env` auf dem Server:

| Einstellung | Wert |
|---|---|
| `HOST` | `127.0.0.1` |
| `DATABASE_URL` | Session Pooler von Supabase (wie lokal) |
| `TELEMETRY_API_KEY` | **neuen** Zufallswert erzeugen (Befehl siehe Haupt-README), nicht den lokalen wiederverwenden |
| `FRONTEND_URL` | `https://<name>.vercel.app` |
| `CLIENT_IP_HEADER` | `x-forwarded-for` (setzt Caddy, für das Rate-Limit pro Besucher) |

## 5. Simulator einrichten

```bash
cd /opt/factorypulse/app/simulator
sudo -u factorypulse npm ci --omit=dev   # TypeScript wird nur für die Typprüfung gebraucht
sudo -u factorypulse cp .env.example .env
sudo -u factorypulse nano .env
sudo chmod 600 .env
```

`BACKEND_URL=http://127.0.0.1:3001`, `TELEMETRY_API_KEY` = derselbe Wert wie im Backend, `OVERHEAT_MACHINE` leer lassen.

## 6. Dienste starten

```bash
cp /opt/factorypulse/app/deploy/vps/factorypulse-*.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now factorypulse-backend factorypulse-simulator

systemctl status factorypulse-backend factorypulse-simulator
journalctl -u factorypulse-backend -f   # Logs live ansehen (Strg + C beendet nur die Anzeige)
curl http://127.0.0.1:3001/api/health  # {"status":"ok","database":"connected"}
```

## 7. HTTPS mit Caddy

1. Beim Domain-Anbieter einen **A-Eintrag** `api.example.de → <SERVER-IP>` anlegen und warten, bis er aktiv ist.
2. Caddy nach der [offiziellen Anleitung für Ubuntu](https://caddyserver.com/docs/install#debian-ubuntu-raspbian) installieren.
3. `deploy/vps/Caddyfile` nach `/etc/caddy/Caddyfile` kopieren, die Domain eintragen und `systemctl reload caddy` ausführen.
4. Prüfen: `https://api.example.de/api/health` im Browser öffnen.

## 8. Dashboard auf Vercel

1. Bei Vercel das GitHub-Repository importieren.
2. **Root Directory:** `frontend`. Framework und Build-Befehl erkennt Vercel selbst.
3. **Environment Variable:** `NEXT_PUBLIC_BACKEND_URL=https://api.example.de`, dann deployen. Der Wert wird beim Build eingebaut. Nach einer Änderung muss deshalb neu deployt werden.
4. Die Vercel-Adresse als `FRONTEND_URL` in `backend/.env` eintragen und `systemctl restart factorypulse-backend` ausführen. Ohne diesen Schritt blockieren CORS und die Herkunftsprüfung das Dashboard.

Danach die Checkliste [docs/gesamttest.md](../../docs/gesamttest.md) mit der Live-Version durchgehen (ohne den Schritt mit `Strg + C`; auf dem Server entspricht dem `systemctl restart factorypulse-backend`).

## Aktualisieren

```bash
cd /opt/factorypulse/app
sudo -u factorypulse git pull
cd backend && sudo -u factorypulse npm ci && sudo -u factorypulse npm run build && cd ..
cd simulator && sudo -u factorypulse npm ci --omit=dev && cd ..
systemctl restart factorypulse-backend factorypulse-simulator
```

Das Dashboard aktualisiert Vercel bei jedem Push automatisch.

## Hinweise

- **Sicherungen:** Der kostenlose Supabase-Plan macht keine automatischen Backups. Die Daten sind simuliert, ein Verlust wäre also kein Schaden.
- **Datenmenge:** Etwa 7 200 Minutenwerte pro Tag. Die 500 MB des kostenlosen Plans reichen damit lange.
- **Pausieren:** Supabase pausiert kostenlose Projekte nach einer Woche ohne Datenbankaktivität. Solange der Simulator läuft, passiert das nicht.
