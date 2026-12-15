# Planning Poker

A real-time planning poker app for agile estimation sessions. Free, self-hosted, no session limits.

## What it does

- **Moderator** creates a session, picks a card set (Fibonacci, pAPARazzi, or custom), and shares the link
- **Participants** join via the link or by entering the session code + their display name
- Everyone picks a card privately — others only see who has voted, not what they picked
- Moderator reveals all votes at once, triggering average and median calculation
- When everyone picks the same card, a brief celebration reveals their shared choice
- Moderator can start a new round, triggering a brief announcement for everyone, or edit the card set mid-session
- Each person can turn animations on or off; the preference is saved in their browser and defaults to their system's motion setting
- Past rounds are visible in a collapsible history panel

## Stack

- **Frontend** — React + Vite + TypeScript + Tailwind CSS, hosted on GitHub Pages
- **Backend** — Firebase Firestore (real-time listeners) + Firebase Anonymous Auth
- **Cloud Functions** — vote aggregation (average, median, distribution) computed server-side on each vote write

## Running locally

1. Copy `.env.example` to `.env` and fill in your Firebase project credentials
2. Enable **Anonymous Authentication** in Firebase Console → Authentication → Sign-in method
3. Deploy Firestore security rules: `firebase deploy --only firestore:rules`

```bash
npm install --legacy-peer-deps
npm run dev
```

## Deploying

Pushes to `main` automatically build and deploy to GitHub Pages via GitHub Actions.

Add your Firebase credentials as repository secrets (Settings → Secrets → Actions):
`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
`VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`

Then enable GitHub Pages: Settings → Pages → Source → **GitHub Actions**.

## How identity works

Users are identified via Firebase Anonymous Auth. The credential is persisted in `localStorage`, so the same browser automatically rejoins as the same user after a refresh. Clearing site data or switching browsers creates a new identity.

## Local read-only admin panel

With dependencies installed and `.env` configured as above, run:

```bash
npm run admin
```

Open the printed `http://127.0.0.1:4174/` address. Stop the panel with Ctrl+C;
restart it to fetch a fresh snapshot. Set `ADMIN_PORT` in your environment to
choose another port. The panel binds only to localhost, is separate from the
deployed app, and keeps its snapshot in memory rather than writing it to disk.
Anyone with access to the panel on your machine can see the snapshot.

The panel signs in anonymously using the same Firebase project configuration
as the app. It does not need a service account or privileged credentials. It
reads all session documents and their participants and rounds at startup; it
does not read votes or other collections. Each launch incurs Firestore reads
proportional to the data fetched. The existing Firestore rules must allow
authenticated reads, and Anonymous Authentication must be enabled. Each launch
creates a new anonymous Firebase Authentication user for the panel; this user
does not join a session.

Session status is the recorded open/closed state, not an online indicator.
Last round activity is the latest round start or end timestamp, not an exact
last visit or vote time. Participant last-seen timestamps update on joining and
voting, not continuously. Sessions are sorted by the most recent participant
last-seen timestamp, newest first, with missing timestamps last. Users are grouped by anonymous Firebase UID, so
different browsers or cleared site data may appear as different people.
This first version cannot close, reopen or delete sessions.

## Tests

```bash
npm test
npm run test:admin
```
