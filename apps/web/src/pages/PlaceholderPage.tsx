import { Link } from 'react-router'

interface PlaceholderPageProps {
  title: string
  phase: string
  detail: string
}

export function PlaceholderPage({ title, phase, detail }: PlaceholderPageProps) {
  return (
    <section className="mx-auto max-w-6xl px-5 py-16">
      <p className="text-sm font-semibold text-blue-700">예정된 작업 · {phase}</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-4 max-w-xl leading-7 text-slate-600">{detail}</p>
      <p className="mt-3 text-sm text-slate-500">이 페이지의 실제 서비스 기능은 아직 구현되지 않았습니다.</p>
      <Link to="/explore" className="mt-6 inline-block text-sm font-semibold text-blue-700 underline underline-offset-4">
        탐색 화면으로 돌아가기
      </Link>
    </section>
  )
}
