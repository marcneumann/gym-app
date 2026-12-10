# Gym-App

Trainings-Tracker im Hevy-Stil: Übungskatalog (~110 Übungen, Deutsch) mit Muskel-Grafik, Favoriten,
eigene Übungen, Training loggen (Sätze/Gewicht/Wdh.), Supersätze, Pausen-Timer, Statistiken & Diagramme
pro Übung, Vorlagen, Backup (JSON). Daten liegen in SQLite auf dem Server.

## Installation auf dem Server (Docker)

### Voraussetzungen
- Ein Server (Linux, NAS, Raspberry Pi, VPS …) mit **Docker** und dem **Docker-Compose-Plugin**
  (Test: `docker --version` und `docker compose version`).
- `git` zum Herunterladen des Projekts.
- Port **3111** frei (oder in `docker-compose.yml` ändern).

### 1. Projekt herunterladen
```bash
git clone https://github.com/marcneumann/gym-app.git
cd gym-app
```

### 2. Optional: Einstellungen anpassen
In `docker-compose.yml`:
- `ports: "3111:3000"` – links steht der Port auf dem Server (hier 3111), rechts der interne Container-Port (nicht ändern).
- `TZ: Europe/Berlin` – Zeitzone (wirkt sich auf die Wochen-Statistik aus).
- `./data:/data` – Speicherort der Datenbank auf dem Server.

### 3. Bauen und starten
```bash
docker compose up -d --build
```
Der erste Build dauert ein paar Minuten. Danach läuft der Container im Hintergrund und startet
nach einem Neustart des Servers automatisch wieder (`restart: unless-stopped`).

### 4. Aufrufen
Im Browser `http://<server-ip>:3111` öffnen. Auf dem Handy im Browser „Zum Startbildschirm hinzufügen“
wählen, dann verhält sich die App wie eine normale App.

### Prüfen und Fehlersuche
```bash
docker compose ps            # Status (sollte "healthy" werden)
docker compose logs -f gym   # Logs ansehen
```

### Update auf eine neue Version
```bash
cd gym-app
git pull
docker compose up -d --build
```
Deine Daten bleiben erhalten, sie liegen außerhalb des Containers in `./data`.

### Stoppen / Entfernen
```bash
docker compose down          # Container stoppen und entfernen (Daten bleiben in ./data)
```

### Daten sichern
- Alles liegt in `./data/gym.db` (plus `gym.db-wal`/`gym.db-shm`). Am einfachsten: Container kurz stoppen
  (`docker compose stop`) und den Ordner `data` kopieren.
- Alternativ in der App unter **Statistik → Backup exportieren** eine JSON-Datei herunterladen.
  Wiederherstellen über **Backup importieren** (ersetzt alle bestehenden Daten).

### Zugriff von außen
Die App hat **keinen Login**. Betreibe sie nur im Heimnetz oder per VPN. Für den Zugriff über das Internet
setze einen Reverse-Proxy (z. B. Caddy, Nginx Proxy Manager oder Traefik) mit HTTPS und Anmeldung davor.
Der Pausen-Timer-Ton und die Installation als App funktionieren am zuverlässigsten über HTTPS.

## Entwicklung

```bash
npm install
npm run dev     # Server :3000 + Vite :5173
npm test        # API-Tests
```

## Quellen und Lizenzen
- Übungsfotos: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (gemeinfrei / Unlicense), verkleinert in `web/public/exercises`.
- Körper-Grafik: Muskel-Polygone aus [react-body-highlighter](https://github.com/giavinh79/react-body-highlighter) (MIT), Lizenz in `web/src/anatomy`.
