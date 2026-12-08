function asIso(value) {
  if (!value || typeof value.toDate !== 'function') return null
  const date = value.toDate()
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function latestRoundTime(rounds) {
  const timestamps = rounds.flatMap(({ data }) => [
    asIso(data.startedAt),
    asIso(data.endedAt),
  ]).filter(Boolean)
  return timestamps.sort().at(-1) ?? null
}

// Keep the number of concurrent Firestore reads bounded for large databases.
async function mapConcurrent(items, limit, mapper) {
  const results = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await mapper(items[index])
    }
  }))
  return results
}

export async function loadSnapshot(source) {
  const sessions = await source.listSessions()
  const result = await mapConcurrent(sessions, 8, async ({ id, data }) => {
    const [participants, rounds] = await Promise.all([
      source.listParticipants(id),
      source.listRounds(id),
    ])
    const mappedParticipants = participants.map(({ id: userId, data: participant }) => ({
      userId,
      name: participant.name ?? '',
      joinedAt: asIso(participant.joinedAt),
      lastSeen: asIso(participant.lastSeen),
    }))
    const lastSeen = mappedParticipants.reduce(
      (latest, participant) => participant.lastSeen && (!latest || participant.lastSeen > latest)
        ? participant.lastSeen
        : latest,
      null,
    )
    return {
      id,
      name: data.sessionName ?? '',
      state: data.state ?? 'unknown',
      moderatorId: data.moderatorId ?? '',
      createdAt: asIso(data.createdAt),
      lastRoundActivity: latestRoundTime(rounds),
      lastSeen,
      roundCount: rounds.length,
      participants: mappedParticipants,
    }
  })

  result.sort((a, b) => (b.lastSeen ?? '').localeCompare(a.lastSeen ?? ''))
  return { fetchedAt: new Date().toISOString(), sessions: result }
}
