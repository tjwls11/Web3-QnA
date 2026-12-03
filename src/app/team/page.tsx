import { Header } from '@/components/header'

const teamMembers = [
  {
    name: '백서진',
    role: '프로젝트 총괄',
    contribution: '서비스 구조 설계와 스마트 컨트랙트',
  },
  {
    name: '최경규',
    role: '백엔드와 서비스 연동',
    contribution: 'API 연동과 관심 태그 알림 구조',
  },
  {
    name: '박형진',
    role: '토큰과 데이터 설계',
    contribution: '보상 처리와 질문 데이터 관리',
  },
  {
    name: '이명주',
    role: '프론트엔드와 사용성',
    contribution: '질문 화면과 거래 상태 안내',
  },
  {
    name: '조윤혜',
    role: '테스트와 활동 기록',
    contribution: '통합 기능 점검과 결과 정리',
  },
]

export default function TeamPage() {
  return (
    <>
      <Header />

      <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
        <section aria-labelledby="team-heading">
          <header className="mb-8 sm:mb-10">
            <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-primary">
              2026-2 비마학습동아리
            </p>
            <h1 id="team-heading" className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              WAK를 만드는 사람들
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-600">
              질문이 모이고, 지식이 보상으로 이어지는 공간을 함께 만듭니다.
            </p>
          </header>

          <div className="mb-2 flex items-center justify-between border-b border-slate-300 pb-3">
            <h2 className="text-xs font-semibold tracking-[0.12em] text-slate-500">
              OUR TEAM
            </h2>
            <span className="text-xs text-slate-500">
              정보보호학전공 5명
            </span>
          </div>

          <ol className="divide-y divide-slate-200" aria-label="WAK 팀원과 역할">
            {teamMembers.map((member, index) => (
              <li
                key={member.name}
                className="grid grid-cols-[1.5rem_1fr] gap-x-4 gap-y-1.5 py-4 sm:grid-cols-[2rem_7rem_11rem_1fr] sm:items-center sm:gap-x-5 sm:py-5"
              >
                <span className="pt-1 text-xs tabular-nums text-slate-400 sm:pt-0" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="text-lg font-semibold tracking-tight text-slate-900">
                  {member.name}
                </h3>
                <p className="col-start-2 text-sm font-medium text-primary sm:col-start-auto">
                  {member.role}
                </p>
                <p className="col-start-2 text-sm leading-6 text-slate-600 sm:col-start-auto">
                  {member.contribution}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <details className="group mt-8 border-y border-slate-300">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-medium text-slate-800 [&::-webkit-details-marker]:hidden">
            <span>서비스 시연영상 보기</span>
            <span className="text-xl font-normal text-slate-500 transition-transform group-open:rotate-45" aria-hidden="true">
              +
            </span>
          </summary>
          <div className="pb-5">
            <video
              src="/videos/demo.mp4"
              controls
              preload="none"
              aria-label="WAK 서비스 시연영상"
              className="aspect-video w-full rounded-lg bg-slate-950"
            />
          </div>
        </details>
      </main>
    </>
  )
}
