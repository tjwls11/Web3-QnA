import assert from 'node:assert/strict'
import test from 'node:test'
import { loadQuestionList } from '../src/lib/question-list.ts'

function databaseFixture(questions, counts = [], authUsers = [], users = []) {
  const reads = []
  const records = { questions, authUsers, users }
  return {
    reads,
    collection(name) {
      return {
        find(filter, options) {
          reads.push({ name, filter, options })
          return {
            sort() { return this },
            async toArray() { return records[name] || [] },
          }
        },
        aggregate(pipeline) {
          reads.push({ name, pipeline })
          return { async toArray() { return counts } }
        },
        updateOne() { throw new Error('A list read must never write data') },
      }
    },
  }
}

const question = (id, author = '0xabc') => ({
  id, author, title: 'A question', content: 'Question body',
  createdAt: new Date('2026-10-01T00:00:00Z'),
  answerCount: 999, reward: 100, status: 'open',
})

test('uses actual answer counts, preserves list order, and prefers auth profiles', async () => {
  const db = databaseFixture(
    [question('2', '0xABC'), question('1', '0xdef')],
    [{ _id: '2', count: 3 }],
    [{ walletAddress: '0xabc', userName: 'Current name', avatarUrl: '/avatar.png', password: 'never-public', tokenBalance: 500 }],
    [{ address: '0xabc', userName: 'Legacy name' }],
  )
  const result = await loadQuestionList(db)
  assert.deepEqual(result.map(q => q.id), ['2', '1'])
  assert.deepEqual(result.map(q => q.answerCount), ['3', '0'])
  assert.deepEqual(result[0].authorProfile, { userName: 'Current name', avatarUrl: '/avatar.png' })
  assert.equal(result[0].reward, '100')
  assert.equal(result[0].createdAt, String(Date.parse('2026-10-01T00:00:00Z')))
  assert.ok(!JSON.stringify(result).includes('never-public'))
  assert.ok(!JSON.stringify(result).includes('tokenBalance'))
  assert.deepEqual(db.reads.find(r => r.name === 'authUsers').options.projection,
    { _id: 0, walletAddress: 1, userName: 1, avatarUrl: 1 })
})

test('falls back to legacy profiles and then abbreviated addresses', async () => {
  const db = databaseFixture([question('1'), question('2', '0x1234567890')], [], [],
    [{ address: '0xabc', userName: 'Legacy name' }])
  const result = await loadQuestionList(db)
  assert.deepEqual(result[0].authorProfile, { userName: 'Legacy name', avatarUrl: null })
  assert.deepEqual(result[1].authorProfile, { userName: '0x1234...7890', avatarUrl: null })
})

test('database reads stay constant for many questions and authors', async () => {
  const db = databaseFixture(Array.from({ length: 200 }, (_, i) => question(String(i), `0x${i}`)))
  const result = await loadQuestionList(db)
  assert.equal(result.length, 200)
  assert.equal(db.reads.length, 4)
  assert.equal(db.reads.find(r => r.name === 'answers').pipeline[0].$match.questionId.$in.length, 200)
})

test('empty lists avoid answer and profile queries', async () => {
  const db = databaseFixture([])
  assert.deepEqual(await loadQuestionList(db), [])
  assert.equal(db.reads.length, 1)
})

test('a profile lookup failure does not hide the question list', async () => {
  const db = databaseFixture([question('1')], [{ _id: '1', count: 2 }])
  const baseCollection = db.collection.bind(db)
  db.collection = name => name === 'authUsers' || name === 'users'
    ? { find() { return { async toArray() { throw new Error('Profile lookup failed') } } } }
    : baseCollection(name)
  const result = await loadQuestionList(db)
  assert.equal(result.length, 1)
  assert.equal(result[0].answerCount, '2')
  assert.equal(result[0].authorProfile.avatarUrl, null)
})
