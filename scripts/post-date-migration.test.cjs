const { test } = require('node:test')
const assert = require('node:assert/strict')
const { planDates, planLateOctoberDates } = require('./post-date-migration.cjs')

test('keeps question/answer chronology and intervals inside October in Seoul', () => {
  const documents = {
    questions: [{ _id: 'q1', createdAt: new Date('2025-12-07T09:47:14Z') }],
    answers: [{ _id: 'a1', createdAt: new Date('2025-12-23T05:56:19Z') }],
  }
  const plan = planDates(documents)
  assert.equal(plan.length, 2)
  assert.equal(plan[1].newDate - plan[0].newDate, documents.answers[0].createdAt - documents.questions[0].createdAt)
  for (const row of plan) {
    const seoul = new Date(row.newDate.getTime() + 9 * 3600000)
    assert.equal(seoul.getUTCFullYear(), 2026)
    assert.equal(seoul.getUTCMonth(), 9)
  }
  assert.equal(documents.questions[0].createdAt.toISOString(), '2025-12-07T09:47:14.000Z')
})

test('compresses large date ranges without reversing order or leaving October', () => {
  const plan = planDates({ questions: [
    { _id: '1', createdAt: new Date('2020-01-01') },
    { _id: '2', createdAt: new Date('2022-01-01') },
    { _id: '3', createdAt: new Date('2025-01-01') },
  ], answers: [] })
  assert.ok(plan[0].newDate < plan[1].newDate)
  assert.ok(plan[1].newDate < plan[2].newDate)
  assert.ok(plan[2].newDate < new Date('2026-11-01T00:00:00+09:00'))
})

test('does not invent dates for invalid or missing source dates', () => {
  assert.throws(() => planDates({ questions: [{ _id: '1' }], answers: [] }), /valid Date/)
  assert.deepEqual(planDates({ questions: [], answers: [] }), [])
})

test('spreads questions across late October and places every answer after its own question', () => {
  const documents = { questions: Array.from({ length: 7 }, (_, i) => ({
    _id: `q${i}`, id: String(i), createdAt: new Date(1700000000000 + i * 1000),
  })), answers: [
    { _id: 'a1', questionId: '0', createdAt: new Date(1700000100000) },
    { _id: 'a2', questionId: '6', createdAt: new Date(1700000200000) },
    { _id: 'a3', questionId: '6', createdAt: new Date(1700000300000) },
  ] }
  const plan = planLateOctoberDates(documents)
  const questionRows = plan.filter(r => r.collection === 'questions')
  const answerRows = plan.filter(r => r.collection === 'answers')
  assert.equal(new Set(questionRows.map(r => r.newDate.toISOString().slice(0, 10))).size, 7)
  for (const row of plan) {
    const seoul = new Date(row.newDate.getTime() + 9 * 3600000)
    assert.equal(seoul.getUTCFullYear(), 2026)
    assert.equal(seoul.getUTCMonth(), 9)
    assert.ok(seoul.getUTCDate() >= 20 && seoul.getUTCDate() <= 31)
  }
  for (const row of answerRows) {
    const answer = documents.answers.find(a => a._id === row._id)
    const question = documents.questions.find(q => q.id === answer.questionId)
    assert.ok(row.newDate > questionRows.find(q => q._id === question._id).newDate)
  }
  const sameQuestion = answerRows.filter(r => r._id === 'a2' || r._id === 'a3')
  assert.ok(sameQuestion[0].newDate < sameQuestion[1].newDate)
})

test('refuses to randomize orphan answers', () => {
  assert.throws(() => planLateOctoberDates({ questions: [], answers: [
    { _id: 'a', questionId: 'missing', createdAt: new Date() },
  ] }), /no matching question/)
})
