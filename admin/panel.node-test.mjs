import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'

test('renders, filters, groups identities, and treats database names as text', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8')
  const script = await readFile(new URL('./app.js', import.meta.url), 'utf8')
  const dom = new JSDOM(html, { url: 'http://127.0.0.1:4174/', runScripts: 'outside-only' })
  const user = { userId: 'uid-1', name: '<img src=x onerror=alert(1)>', lastSeen: null }
  dom.window.fetch = async () => ({
    ok: true,
    json: async () => ({
      fetchedAt: '2024-01-01T00:00:00.000Z',
      sessions: [
        { id: 'a', name: 'First', state: 'open', moderatorId: 'uid-1', createdAt: null, lastRoundActivity: null, lastSeen: '2025-03-01T00:00:00.000Z', roundCount: 0, participants: [user] },
        { id: 'b', name: 'Second', state: 'open', moderatorId: '', createdAt: null, lastRoundActivity: null, roundCount: 0, participants: [user] },
        { id: 'c', name: 'Closed', state: 'closed', moderatorId: '', createdAt: null, lastRoundActivity: null, roundCount: 0, participants: [] },
      ],
    }),
  })
  dom.window.eval(script)
  await new Promise((resolve) => setTimeout(resolve, 0))
  const doc = dom.window.document
  assert.equal(doc.querySelectorAll('#sessions .card').length, 2)
  assert.match(doc.querySelector('#sessions .card').textContent, /Latest participant last seen:/)
  assert.equal(doc.querySelectorAll('#users .card').length, 1)
  assert.equal(doc.querySelectorAll('#users li').length, 2)
  assert.equal(doc.querySelectorAll('img').length, 0)
  assert.match(doc.querySelector('#sessions').textContent, /<img src=x/)
  const state = doc.querySelector('#state')
  state.value = 'all'
  state.dispatchEvent(new dom.window.Event('change'))
  assert.equal(doc.querySelectorAll('#sessions .card').length, 3)
  const search = doc.querySelector('#search')
  search.value = 'uid-1'
  search.dispatchEvent(new dom.window.Event('input'))
  assert.equal(doc.querySelectorAll('#sessions .card').length, 2)
  search.value = 'nothing'
  search.dispatchEvent(new dom.window.Event('input'))
  assert.match(doc.querySelector('#sessions').textContent, /No matching sessions/)
  dom.window.close()
})
