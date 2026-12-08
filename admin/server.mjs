import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { initializeApp, deleteApp } from 'firebase/app'
import { getAuth, signInAnonymously } from 'firebase/auth'
import { collection, getDocsFromServer, getFirestore, terminate } from 'firebase/firestore'
import { loadSnapshot } from './snapshot.mjs'

const config = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
}

if (!config.apiKey || !config.projectId || !config.appId) {
  throw new Error('Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_APP_ID in .env.')
}

const port = Number(process.env.ADMIN_PORT ?? 4174)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('ADMIN_PORT must be an integer between 1 and 65535.')
}

const app = initializeApp(config)
const auth = getAuth(app)
const db = getFirestore(app)

async function list(...path) {
  const snapshot = await getDocsFromServer(collection(db, ...path))
  return snapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() }))
}

console.log(`Reading sessions from Firebase project ${config.projectId}...`)
try {
  await signInAnonymously(auth)
  const snapshot = await loadSnapshot({
    listSessions: () => list('sessions'),
    listParticipants: (id) => list('sessions', id, 'participants'),
    listRounds: (id) => list('sessions', id, 'rounds'),
  })
  await terminate(db)
  await deleteApp(app)

  const files = await Promise.all([
    readFile(new URL('./index.html', import.meta.url)),
    readFile(new URL('./app.js', import.meta.url)),
    readFile(new URL('./style.css', import.meta.url)),
  ])
  const routes = new Map([
    ['/', ['text/html; charset=utf-8', files[0]]],
    ['/app.js', ['text/javascript; charset=utf-8', files[1]]],
    ['/style.css', ['text/css; charset=utf-8', files[2]]],
    ['/snapshot', ['application/json; charset=utf-8', JSON.stringify(snapshot)]],
  ])

  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
    if (req.headers.host !== `127.0.0.1:${port}`) {
      res.writeHead(400).end('Invalid host')
      return
    }
    if (req.method !== 'GET') {
      res.writeHead(405, { Allow: 'GET' }).end('Method not allowed')
      return
    }
    const route = routes.get(req.url)
    if (!route) {
      res.writeHead(404).end('Not found')
      return
    }
    res.writeHead(200, { 'Content-Type': route[0] }).end(route[1])
  })
  server.listen(port, '127.0.0.1', () => {
    console.log(`Loaded ${snapshot.sessions.length} sessions. Open http://127.0.0.1:${port}/`)
    console.log('The snapshot is in memory only. Restart to fetch fresh data; Ctrl+C stops the panel.')
  })
} catch (error) {
  console.error('Could not load the admin snapshot:', error)
  await terminate(db)
  await deleteApp(app)
  process.exitCode = 1
}
