'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Header } from '@/components/header'

interface TeamMember {
  name: string
  role: string
  github?: string
  image?: string
  githubUsername?: string
}

const teamMembers: TeamMember[] = [
  {
    name: '백서진',
    role: '프로젝트 총괄',
    github: 'https://github.com/tjwls11',
    image: '/team/seojin.jpg',
    githubUsername: 'tjwls11',
  },
  {
    name: '최경규',
    role: '백엔드와 서비스 연동',
    image: '/team/jihyun.jpg',
  },
  {
    name: '박형진',
    role: '토큰과 데이터 설계',
    github: 'https://github.com/hamzgi',
    githubUsername: 'hamzgi',
    image: '/team/han.jpg',
  },
  {
    name: '이명주',
    role: '프론트엔드와 사용성',
    github: 'https://github.com/myoungjoo1',
    githubUsername: 'myoungjoo1',
    image: '/team/seojin.jpg',
  },
  {
    name: '조윤혜',
    role: '테스트와 활동 기록',
    github: 'https://github.com/cloud0135',
    githubUsername: 'cloud0135',
    image: '/team/jihyun.jpg',
  },
]

function TeamCard({ member }: { member: TeamMember }) {
  const [githubAvatar, setGithubAvatar] = useState<string | null>(null)
  const [isHover, setIsHover] = useState(false)

  const handleMouseEnter = () => {
    setIsHover(true)

    if (member.githubUsername && !githubAvatar) {
      fetch(`https://api.github.com/users/${member.githubUsername}`)
        .then((res) => res.json())
        .then((data) => {
          if (data && data.avatar_url) {
            setGithubAvatar(data.avatar_url)
          }
        })
        .catch((err) => {
          console.error('GitHub 프로필 불러오기 실패:', err)
        })
    }
  }

  const handleMouseLeave = () => {
    setIsHover(false)
  }

  const imageSrc = isHover && githubAvatar ? githubAvatar : member.image

  const card = (
      <div
        className={`relative w-full aspect-3/4 overflow-hidden rounded-2xl shadow-md transition-transform duration-300 group-hover:-translate-y-2 ${member.github ? 'cursor-pointer' : ''}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt={member.name}
            fill
            sizes="(max-width: 640px) 100vw, 320px"
            unoptimized={imageSrc.startsWith('https://')}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-slate-700 via-slate-800 to-slate-950" aria-hidden="true">
            <span className="flex h-32 w-32 items-center justify-center rounded-full border border-white/15 bg-white/10 text-5xl font-semibold tracking-tight text-white">
              {member.name.slice(-2)}
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 via-black/40 to-transparent p-4">
          <h2 className="text-lg font-semibold text-white">{member.name}</h2>
          <p className="text-sm text-gray-200">{member.role}</p>
          {member.github && (
            <p className="mt-1 text-xs text-gray-300 opacity-80">
              {isHover ? 'GitHub 프로필 보기 →' : '카드를 클릭하면 GitHub로 이동'}
            </p>
          )}
        </div>
      </div>
  )

  return member.github ? (
    <Link href={member.github} target="_blank" rel="noopener noreferrer"
      className="group block w-full max-w-xs"
      aria-label={`${member.name} GitHub 프로필로 이동`}>
      {card}
    </Link>
  ) : (
    <article className="group block w-full max-w-xs" aria-label={`${member.name} ${member.role}`}>
      {card}
    </article>
  )
}

export default function TeamPage() {
  return (
    <>
      <Header />

      <main className="container mx-auto px-4">
        <section className="py-16 md:py-24">
          <div className="mb-10 text-center">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
              팀 소개
            </h1>
            <p className="mt-3 text-sm text-muted-foreground">
              2026-2 비마학습동아리 WAK
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-10 md:gap-12">
            {teamMembers.map((member) => (
              <TeamCard key={member.name} member={member} />
            ))}
          </div>
          <br />
          <div className="mb-10 text-center mt-10 ">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
              시연영상
            </h2>
            <video
              src="/videos/demo.mp4"
              controls
              preload="none"
              className="w-full h-full max-w-4xl mx-auto object-cover mt-10"
            />
          </div>
        </section>
      </main>
    </>
  )
}
