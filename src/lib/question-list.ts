import type { Db } from 'mongodb'

export type QuestionAuthorProfile = {
  userName: string
  avatarUrl: string | null
}

// Keep the number of database reads constant as the question list grows.
// Only public profile fields are included in this unauthenticated response.
export async function loadQuestionList(db: Db) {
  const questions = await db.collection('questions')
    .find({})
    .sort({ createdAt: -1 })
    .toArray()

  if (questions.length === 0) return []

  const questionIds = questions.map((question) => String(question.id))
  const addresses = [...new Set(questions
    .map((question) => String(question.author || '').toLowerCase())
    .filter(Boolean))]

  const [answerCounts, authUsers, users] = await Promise.all([
    db.collection('answers').aggregate<{ _id: string; count: number }>([
      { $match: { questionId: { $in: questionIds } } },
      { $group: { _id: '$questionId', count: { $sum: 1 } } },
    ]).toArray(),
    db.collection('authUsers').find(
      { walletAddress: { $in: addresses } },
      { projection: { _id: 0, walletAddress: 1, userName: 1, avatarUrl: 1 } },
    ).toArray().catch(() => []),
    db.collection('users').find(
      { address: { $in: addresses } },
      { projection: { _id: 0, address: 1, userName: 1 } },
    ).toArray().catch(() => []),
  ])

  const counts = new Map(answerCounts.map((row) => [String(row._id), row.count]))
  const profiles = new Map<string, QuestionAuthorProfile>()
  for (const user of users) {
    if (!user.address) continue
    profiles.set(String(user.address).toLowerCase(), {
      userName: user.userName || '',
      avatarUrl: null,
    })
  }
  // Match the existing by-wallet endpoint: authUsers takes precedence.
  for (const user of authUsers) {
    if (!user.walletAddress) continue
    profiles.set(String(user.walletAddress).toLowerCase(), {
      userName: user.userName || '',
      avatarUrl: user.avatarUrl || null,
    })
  }

  return questions.map((question) => {
    const author = String(question.author || '').toLowerCase()
    return {
      id: String(question.id),
      author: question.author,
      title: question.title,
      content: question.content,
      contentHash: question.contentHash || '',
      reward: (question.reward || 0).toString(),
      tags: question.tags || [],
      createdAt: question.createdAt.getTime().toString(),
      status: question.status || 'open',
      answerCount: (counts.get(String(question.id)) || 0).toString(),
      githubUrl: question.githubUrl || '',
      viewCount: (question.viewCount || 0).toString(),
      authorProfile: profiles.get(author) || {
        userName: author.slice(0, 6) + '...' + author.slice(-4),
        avatarUrl: null,
      },
    }
  })
}
