import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadSnapshot } from './snapshot.mjs'

const timestamp = (value) => ({ toDate: () => new Date(value) })

test('uses the latest round start or end and retains participants across sessions', async () => {
  const source = {
    listSessions: async () => [
      { id: 'old', data: { sessionName: 'Old', state: 'open', createdAt: timestamp('2024-01-01') } },
      { id: 'new', data: { sessionName: 'New', state: 'closed', moderatorId: 'u1' } },
      { id: 'empty', data: { sessionName: 'Empty', state: 'open' } },
    ],
    listParticipants: async (id) => ({
      old: [
        { id: 'u1', data: { name: 'Alice', lastSeen: timestamp('2025-01-01') } },
        { id: 'u2', data: { name: 'Bob', lastSeen: timestamp('2025-03-01') } },
        { id: 'u3', data: { name: 'Unknown' } },
      ],
      new: [{ id: 'u1', data: { name: 'Ali', lastSeen: timestamp('2025-02-01') } }],
      empty: [{ id: 'u4', data: { name: 'No timestamp' } }],
    })[id],
    listRounds: async (id) => ({
      old: [{ id: '1', data: { startedAt: timestamp('2024-02-01') } }],
      new: [
        { id: '1', data: { startedAt: timestamp('2024-03-01'), endedAt: timestamp('2024-04-01') } },
        { id: '2', data: { startedAt: timestamp('2024-05-01') } },
      ],
      empty: [{ id: '1', data: {} }],
    })[id],
  }
  const snapshot = await loadSnapshot(source)
  assert.deepEqual(snapshot.sessions.map((session) => session.id), ['old', 'new', 'empty'])
  assert.equal(snapshot.sessions[0].lastSeen, '2025-03-01T00:00:00.000Z')
  assert.equal(snapshot.sessions[1].lastSeen, '2025-02-01T00:00:00.000Z')
  assert.equal(snapshot.sessions[2].lastSeen, null)
  assert.equal(snapshot.sessions[0].lastRoundActivity, '2024-02-01T00:00:00.000Z')
  assert.equal(snapshot.sessions[1].lastRoundActivity, '2024-05-01T00:00:00.000Z')
  assert.equal(snapshot.sessions[2].lastRoundActivity, null)
  assert.equal(snapshot.sessions[0].participants[0].userId, 'u1')
  assert.equal(snapshot.sessions[0].participants[0].lastSeen, '2025-01-01T00:00:00.000Z')
  assert.equal(snapshot.sessions[1].roundCount, 2)
  assert.ok(snapshot.fetchedAt)
})

test('limits concurrent session reads and surfaces failures', async () => {
  let running = 0
  let maxRunning = 0
  const source = {
    listSessions: async () => Array.from({ length: 20 }, (_, id) => ({ id: String(id), data: {} })),
    listParticipants: async () => {
      running++
      maxRunning = Math.max(maxRunning, running)
      await new Promise((resolve) => setTimeout(resolve, 2))
      running--
      return []
    },
    listRounds: async () => [],
  }
  assert.equal((await loadSnapshot(source)).sessions.length, 20)
  assert.equal(maxRunning, 8)
  await assert.rejects(loadSnapshot({ ...source, listRounds: async () => { throw new Error('denied') } }), /denied/)
})
