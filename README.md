# Approbear

Approbear ist ein produktionsnaher MVP fuer die Vorbereitung auf die Fachsprachenpruefung Medizin und Zahnmedizin in Deutschland. Die App kombiniert Einstufung, persoenlichen Lernpfad, KI-gestuetztes Sprachtraining, Multiple-Choice- und Lueckentext-Challenges, simulierte Tests, einen Lern-Companion und ein Profil mit Fortschrittslogik.

## Architektur

### Gesamtbild

- `client/`: React + TypeScript + Vite + React Router + TanStack Query + Zustand + Tailwind CSS
- `server/`: Express + TypeScript + Prisma + SQLite + serverseitige Gemini-Integration
- AI-Zugriff liegt ausschliesslich im Backend unter `server/src/services/ai`
- Prisma nutzt SQLite fuer den MVP, ist aber strukturell leicht auf PostgreSQL migrierbar
- Seed-Daten erzeugen einen direkt testbaren Demo-User inklusive Lernpfad, XP und Companion-Historie

### Wichtige technische Entscheidungen

- JWT fuer das MVP: einfach lokal startbar, klarer Protected-Route-Flow, spaeter leicht auf Sessions/Auth-Provider erweiterbar
- Personalisierter Lernpfad pro User: Units und Challenges werden pro Lernpfad gespeichert, Status und Fortschritt bleiben dadurch nutzerindividuell
- Robuste AI-Fallbacks: wenn `GEMINI_API_KEY` fehlt oder Gemini unerwartet antwortet, bleiben Placement, Feedback, Simulation, Companion und Scan nutzbar
- Response-Normalisierung im Backend: JSON-Felder aus Prisma werden zentral serialisiert, damit der Client stabile Typen bekommt
- Incremental XP: wiederholte Versuche farmen keine XP unbegrenzt, sondern nur Score-Verbesserungen

## Ordnerstruktur

```text
.
├── client
│   ├── src
│   │   ├── components
│   │   │   ├── layout
│   │   │   └── ui
│   │   ├── lib
│   │   ├── pages
│   │   ├── stores
│   │   ├── styles
│   │   ├── types
│   │   ├── App.tsx
│   │   └── main.tsx
├── server
│   ├── prisma
│   │   ├── schema.prisma
│   │   └── seed.ts
│   └── src
│       ├── lib
│       ├── middleware
│       ├── routes
│       └── services
│           └── ai
├── .env.example
├── package.json
└── README.md
```

## Kern-Features im MVP

- Auth: Registrierung, Login, Protected Routes
- Onboarding: Begruessung, Selbsteinschaetzung, Wortschatz, Verstaendnis, Freitext, Placement-Auswertung
- Dashboard: naechster sinnvoller Schritt, XP, Streak, Lernpfad-Status
- Learning Path: Units, Challenge-Status, Fortschritt, Simulationsfreigabe
- Challenge-Flow:
  - `ai_speaking`
  - `multiple_choice` mit mehreren Fragen pro Challenge
  - `cloze`
- Simulierter Test: Dialog, Fachvokabular, klinische Szenarien, Ergebnisbericht
- AI Companion: Verlauf, Follow-up-Fragen, Fallback-Antworten
- Scanner: Paste-Flow fuer medizinische Texte mit Erklaerung und Begriffsanalyse
- Profil: Avatar, Sprache, Lerntyp, Fachrichtung, XP-Historie

## Datenmodell

Prisma-Modelle:

- `User`
- `Profile`
- `PlacementResult`
- `LearningPath`
- `Unit`
- `Challenge`
- `ChallengeAttempt`
- `SimulatedTest`
- `SimulatedTestAttempt`
- `XPTransaction`
- `CompanionMessage`
- `ScanAnalysis`

Die zentrale Logik steckt in `server/prisma/schema.prisma`.

## API-Uebersicht

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Onboarding

- `POST /api/onboarding/placement-test`
- `POST /api/onboarding/evaluate`
- `GET /api/onboarding/result`

### Lernen

- `GET /api/learning-path`
- `POST /api/learning-path/generate`
- `GET /api/learning-path/unit/:unitId`
- `GET /api/challenge/:id`
- `POST /api/challenge/:id/submit`

### Simulation / Companion / Scan

- `POST /api/simulated-test/start`
- `POST /api/simulated-test/submit`
- `GET /api/simulated-test/result/:id`
- `POST /api/companion/chat`
- `GET /api/companion/history`
- `POST /api/scan/analyze`
- `GET /api/scan/history`

### Profil / Progress

- `GET /api/profile`
- `PUT /api/profile`
- `PUT /api/profile/avatar`
- `GET /api/progress`
- `GET /api/progress/xp-history`

## Gemini-Integration

Gemini ist rein serverseitig gekapselt:

- `server/src/services/ai/aiClient.ts`
- `server/src/services/ai/placementService.ts`
- `server/src/services/ai/learningPathService.ts`
- `server/src/services/ai/feedbackService.ts`
- `server/src/services/ai/simulationService.ts`
- `server/src/services/ai/companionService.ts`
- `server/src/services/ai/scanService.ts`

Wenn der Key fehlt, greifen deterministische Fallbacks.

## Setup

### 1. Abhaengigkeiten installieren

```bash
npm install
cd server && npm install
cd ../client && npm install
```

### 2. Environment anlegen

```bash
cp .env.example server/.env
```

Dann in `server/.env` mindestens eintragen:

```env
GEMINI_API_KEY=dein_google_ai_key
```

Optional:

```env
GEMINI_MODEL=gemini-2.0-flash
```

### 3. Datenbank initialisieren

```bash
cd server
npx prisma migrate dev --name init
npx prisma db seed
```

### 4. Lokal starten

Im Projekt-Root:

```bash
npm run dev
```

- Client: `http://localhost:5173`
- Server: `http://localhost:3001`

## Demo-Zugang

Nach dem Seed ist dieser Account verfuegbar:

- E-Mail: `demo@approbear.de`
- Passwort: `Demo1234!`

## Tests

```bash
npm test
```

Enthalten sind aktuell:

- Backend-Tests fuer Placement- und Feedback-Fallbacks
- Frontend-Render-Test fuer ein zentrales Feedback-UI-Modul

## Erweiterungspunkte

- echte Audio-/Realtime-Voice statt Text-Simulation
- OCR/Upload-Flow fuer Dokumente im Scanner
- Postgres statt SQLite
- Refresh Tokens / externe Auth-Provider
- feinere Lernpfad-Personalisierung und adaptive Wiederholungslogik

## Hinweis

Approbear dient der Sprachlern- und Pruefungsvorbereitung. AI-Antworten sind Lernunterstuetzung und keine medizinische Beratung.
