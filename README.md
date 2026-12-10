# Gym-App

Trainings-Tracker im Hevy-Stil: Übungskatalog (~110 Übungen, Deutsch) mit Muskel-Grafik, Favoriten,
eigene Übungen, Training loggen (Sätze/Gewicht/Wdh.), Supersätze, Pausen-Timer, Statistiken & Diagramme
pro Übung, Vorlagen, Backup (JSON). Daten liegen in SQLite auf dem Server.

## Installation (Docker)

```bash
docker compose up -d --build
```

App läuft dann auf `http://<server>:3000`. Auf dem Handy im Browser öffnen und
„Zur Startseite hinzufügen“ wählen (PWA). Die Daten liegen in `./data/gym.db` (Volume) – dieses Verzeichnis sichern.
Zeitzone ggf. in `docker-compose.yml` (`TZ`) anpassen.

**Hinweis:** Die App hat keinen Login. Betreibe sie nur im Heimnetz/VPN oder hinter einem Reverse-Proxy mit Authentifizierung.

## Entwicklung

```bash
npm install
npm run dev     # Server :3000 + Vite :5173
npm test        # API-Tests
```
