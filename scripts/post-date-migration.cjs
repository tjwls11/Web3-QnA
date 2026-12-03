const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const dns = require('node:dns')
const crypto = require('node:crypto')
const { MongoClient, BSON } = require('mongodb')

const EJSON = BSON.EJSON
const collections = ['questions', 'answers']

function planDates(documents) {
  const rows = collections.flatMap(collection => documents[collection].map(doc => {
    if (!(doc.createdAt instanceof Date) || !Number.isFinite(doc.createdAt.getTime())) {
      throw new Error('Every selected document must have a valid Date createdAt')
    }
    return { collection, _id: doc._id, oldDate: doc.createdAt }
  }))
  if (!rows.length) return []
  const first = Math.min(...rows.map(row => row.oldDate.getTime()))
  const last = Math.max(...rows.map(row => row.oldDate.getTime()))
  // 2026-10-01 09:00 KST through 2026-10-31 23:59:59.999 KST.
  const start = Date.UTC(2026, 9, 1)
  const end = Date.UTC(2026, 9, 31, 14, 59, 59, 999)
  const scale = last === first ? 1 : Math.min(1, (end - start) / (last - first))
  return rows.map(row => ({ ...row,
    newDate: new Date(start + Math.round((row.oldDate.getTime() - first) * scale)),
  }))
}

function planLateOctoberDates(documents, randomInt = crypto.randomInt) {
  // Validate every original date before producing a new plan.
  planDates(documents)
  const questions = [...documents.questions].sort((a, b) =>
    a.createdAt - b.createdAt || String(a._id).localeCompare(String(b._id)))
  const availableDays = Array.from({ length: 10 }, (_, i) => 20 + i)
  for (let i = availableDays.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1)
    ;[availableDays[i], availableDays[j]] = [availableDays[j], availableDays[i]]
  }
  const days = questions.length <= availableDays.length
    ? availableDays.slice(0, questions.length).sort((a, b) => a - b)
    : questions.map(() => randomInt(20, 30)).sort((a, b) => a - b)
  const questionTimes = new Map()
  const plan = []
  for (let i = 0; i < questions.length; i++) {
    const question = questions[i]
    const candidate = Date.UTC(2026, 9, days[i], randomInt(9, 21) - 9,
      randomInt(0, 60), randomInt(0, 60))
    const previous = plan.at(-1)?.newDate.getTime() || 0
    const newDate = new Date(Math.max(candidate, previous + 1000))
    questionTimes.set(String(question.id), newDate)
    plan.push({ collection: 'questions', _id: question._id, oldDate: question.createdAt, newDate })
  }

  const grouped = new Map()
  for (const answer of documents.answers) {
    const questionId = String(answer.questionId)
    if (!questionTimes.has(questionId)) throw new Error('An answer has no matching question')
    if (!grouped.has(questionId)) grouped.set(questionId, [])
    grouped.get(questionId).push(answer)
  }
  for (const [questionId, answers] of grouped) {
    answers.sort((a, b) => a.createdAt - b.createdAt)
    const questionTime = questionTimes.get(questionId).getTime()
    const firstDay = new Date(questionTime + 9 * 3600000).getUTCDate()
    const lastDay = Math.min(firstDay + 3, 31)
    const times = answers.map(() => {
      // Daytime answers at least one hour after their own question.
      for (let attempt = 0; attempt < 100; attempt++) {
        const time = Date.UTC(2026, 9, randomInt(firstDay, lastDay + 1),
          randomInt(9, 23) - 9, randomInt(0, 60), randomInt(0, 60))
        if (time >= questionTime + 3600000) return time
      }
      return questionTime + 3600000
    }).sort((a, b) => a - b)
    for (let i = 0; i < answers.length; i++) {
      const time = i ? Math.max(times[i], times[i - 1] + 1000) : times[i]
      times[i] = time
      const newDate = new Date(time)
      const seoul = new Date(time + 9 * 3600000)
      if (seoul.getUTCMonth() !== 9 || seoul.getUTCFullYear() !== 2026 || time <= questionTime) {
        throw new Error('Invalid question/answer chronology in generated dates')
      }
      plan.push({ collection: 'answers', _id: answers[i]._id,
        oldDate: answers[i].createdAt, newDate })
    }
  }
  return plan
}

function fingerprint(uri) {
  return crypto.createHash('sha256').update(new URL(uri).hostname).digest('hex')
}

function withoutDate(doc) {
  const { createdAt, ...rest } = doc
  return EJSON.stringify(rest, { relaxed: false })
}

function summary(plan) {
  return collections.map(collection => {
    const rows = plan.filter(row => row.collection === collection)
    const dates = rows.map(row => row.newDate.getTime())
    return { collection, count: rows.length,
      firstNewDate: dates.length ? new Date(Math.min(...dates)).toISOString() : null,
      lastNewDate: dates.length ? new Date(Math.max(...dates)).toISOString() : null }
  })
}

async function main() {
  require('@next/env').loadEnvConfig(path.resolve(__dirname, '..'))
  // An opt-in, per-process workaround; never changes the PC's DNS settings.
  if (process.env.MONGODB_DNS_SERVERS) {
    const servers = process.env.MONGODB_DNS_SERVERS.split(',').map(s => s.trim()).filter(Boolean)
    dns.setServers(servers)
    dns.promises.setServers(servers)
  }
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('MONGODB_URI is missing')
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 })
  try {
    await client.connect()
    const db = client.db('wakqna')
    const args = process.argv.slice(2)
    const apply = args.includes('--apply')
    const restore = args.includes('--restore')
    if (apply && restore) throw new Error('Choose either --apply or --restore')
    if (!apply && !restore) {
      const documents = {}
      for (const collection of collections) documents[collection] = await db.collection(collection).find({}).toArray()
      const strategy = args.includes('--random-late-october') ? 'random-late-october' : 'preserve-intervals'
      const plan = strategy === 'random-late-october' ? planLateOctoberDates(documents) : planDates(documents)
      const directory = path.join(os.homedir(), '.codex', 'backups', 'wakqna',
        `dates-20261203-${crypto.randomUUID().slice(0, 8)}`)
      fs.mkdirSync(directory, { recursive: true })
      const snapshotPath = path.join(directory, 'post-dates.ejson')
      fs.writeFileSync(snapshotPath, EJSON.stringify({
        schemaVersion: 1, database: 'wakqna', targetMonth: '2026-10', strategy,
        clusterFingerprint: fingerprint(uri), documents, plan,
      }, { relaxed: false }), { flag: 'wx' })
      console.log(JSON.stringify({ mode: 'dry-run', strategy, snapshotPath, updates: summary(plan) }))
      return
    }

    const snapshotIndex = args.indexOf('--snapshot')
    if (snapshotIndex < 0 || !args[snapshotIndex + 1]) throw new Error('--snapshot is required')
    const snapshotPath = path.resolve(args[snapshotIndex + 1])
    const snapshot = EJSON.parse(fs.readFileSync(snapshotPath, 'utf8'))
    if (snapshot.schemaVersion !== 1 || snapshot.database !== 'wakqna' ||
      snapshot.clusterFingerprint !== fingerprint(uri)) throw new Error('Snapshot does not match this database')

    const session = client.startSession()
    let modified = 0
    try {
      await session.withTransaction(async () => {
        modified = 0
        for (const collection of collections) {
          const rows = snapshot.plan.filter(row => row.collection === collection)
          if (!rows.length) continue
          const current = await db.collection(collection).find(
            { _id: { $in: rows.map(row => row._id) } }, { session }).toArray()
          const byId = new Map(current.map(doc => [String(doc._id), doc]))
          const writes = []
          for (const row of rows) {
            const doc = byId.get(String(row._id))
            if (!doc) throw new Error('A backed-up document no longer exists')
            const before = restore ? row.newDate : row.oldDate
            const after = restore ? row.oldDate : row.newDate
            if (doc.createdAt.getTime() === after.getTime()) continue
            if (doc.createdAt.getTime() !== before.getTime()) throw new Error('Document date changed since backup')
            writes.push({ updateOne: {
              filter: { _id: row._id, createdAt: before }, update: { $set: { createdAt: after } },
            } })
          }
          if (writes.length) {
            const result = await db.collection(collection).bulkWrite(writes, { session, ordered: true })
            if (result.matchedCount !== writes.length) throw new Error('Not all planned documents matched')
            modified += result.modifiedCount
          }

          // Live view counters may legitimately change after the backup. Compare
          // against the transaction's own read, and never overwrite those fields.
          const afterWrites = await db.collection(collection).find(
            { _id: { $in: rows.map(row => row._id) } }, { session }).toArray()
          for (const doc of afterWrites) {
            if (withoutDate(doc) !== withoutDate(byId.get(String(doc._id)))) {
              throw new Error('Migration altered a field other than createdAt')
            }
          }
        }
      })
    } finally {
      await session.endSession()
    }

    for (const collection of collections) {
      const rows = snapshot.plan.filter(row => row.collection === collection)
      const actual = await db.collection(collection).find({ _id: { $in: rows.map(row => row._id) } }).toArray()
      const byId = new Map(actual.map(doc => [String(doc._id), doc]))
      for (const row of rows) {
        const doc = byId.get(String(row._id))
        const expected = restore ? row.oldDate : row.newDate
        if (!doc || doc.createdAt.getTime() !== expected.getTime()) {
          throw new Error('Post-migration verification failed')
        }
      }
    }
    console.log(JSON.stringify({ mode: restore ? 'restored' : 'applied', modified,
      verified: true, snapshotPath, updates: restore ? undefined : summary(snapshot.plan) }))
  } finally {
    await client.close()
  }
}

module.exports = { planDates, planLateOctoberDates }
if (require.main === module) main().catch(error => {
  // Avoid logging driver error messages, which can include connection details.
  console.error(JSON.stringify({ error: error.name, code: error.code || null,
    detail: error.name === 'Error' ? error.message : 'Database operation failed' }))
  process.exitCode = 1
})
