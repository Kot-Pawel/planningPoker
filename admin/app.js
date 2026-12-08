const state = document.querySelector('#state')
const search = document.querySelector('#search')
const sessionsElement = document.querySelector('#sessions')
const usersElement = document.querySelector('#users')

function element(tag, text, className) {
  const result = document.createElement(tag)
  result.textContent = text
  if (className) result.className = className
  return result
}

function formatTime(value) {
  return value ? new Date(value).toLocaleString() : 'Unknown'
}

function render(snapshot) {
  const term = search.value.trim().toLowerCase()
  const sessions = snapshot.sessions.filter((session) => {
    if (state.value !== 'all' && session.state !== state.value) return false
    return [session.name, session.id, ...session.participants.flatMap((p) => [p.name, p.userId])]
      .some((value) => value.toLowerCase().includes(term))
  })
  document.querySelector('#summary').textContent = `${sessions.length} matching sessions`
  sessionsElement.replaceChildren()
  usersElement.replaceChildren()
  const users = new Map()

  for (const session of sessions) {
    const card = element('article', '', 'card')
    card.append(
      element('h3', session.name || '(unnamed session)'),
      element('p', `ID: ${session.id}`, 'id'),
      element('p', `Status: ${session.state} | Created: ${formatTime(session.createdAt)}`),
      element('p', `Latest participant last seen: ${formatTime(session.lastSeen)}`),
      element('p', `Last round activity: ${formatTime(session.lastRoundActivity)} | Rounds: ${session.roundCount}`),
      element('p', `Participants: ${session.participants.length}`),
    )
    const list = element('ul', '')
    for (const participant of session.participants) {
      const moderator = participant.userId === session.moderatorId ? ' (moderator)' : ''
      list.append(element('li', `${participant.name || '(unnamed)'}${moderator} - ${participant.userId} - last seen: ${formatTime(participant.lastSeen)}`))
      if (!users.has(participant.userId)) users.set(participant.userId, [])
      users.get(participant.userId).push({ session, participant })
    }
    card.append(list)
    sessionsElement.append(card)
  }
  if (!sessions.length) sessionsElement.append(element('p', 'No matching sessions.'))

  for (const [userId, entries] of users) {
    const card = element('article', '', 'card')
    const names = [...new Set(entries.map(({ participant }) => participant.name).filter(Boolean))]
    card.append(element('h3', names.join(' / ') || '(unnamed)'), element('p', `User ID: ${userId}`, 'id'))
    const list = element('ul', '')
    for (const { session, participant } of entries) {
      list.append(element('li', `${session.name || '(unnamed session)'} (${session.id}) - last seen: ${formatTime(participant.lastSeen)}`))
    }
    card.append(list)
    usersElement.append(card)
  }
  if (!users.size) usersElement.append(element('p', 'No participants in matching sessions.'))
}

fetch('/snapshot')
  .then((response) => {
    if (!response.ok) throw new Error(`Snapshot request failed (${response.status})`)
    return response.json()
  })
  .then((snapshot) => {
    document.querySelector('#snapshot-info').textContent = `Snapshot fetched: ${formatTime(snapshot.fetchedAt)}`
    state.addEventListener('change', () => render(snapshot))
    search.addEventListener('input', () => render(snapshot))
    render(snapshot)
  })
  .catch((error) => {
    console.error(error)
    document.querySelector('#error').textContent = `Could not load snapshot: ${error.message}`
  })
