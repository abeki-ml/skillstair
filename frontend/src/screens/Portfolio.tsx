import { skills, projects, user } from '../sampleData'

// Public portfolio + CV page
export default function Portfolio() {
  return (
    <div className="mx-auto min-h-screen max-w-2xl bg-page pb-10">
      <div className="h-24 bg-brand" />
      <div className="flex flex-col gap-3.5 px-5">
        <div className="-mt-12 flex size-20 items-center justify-center rounded-full border-4 border-white bg-sky text-3xl font-bold text-brand" aria-hidden="true">{user.initials}</div>
        <div>
          <h1 className="heading text-[32px]">{user.name}</h1>
          <p className="mt-1 text-lg text-muted">{user.role} · {user.location}</p>
        </div>
        <span className="self-start rounded-full bg-accent-tint px-3.5 py-2 text-base font-semibold text-accent-text">Skillstair certified</span>

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => window.print()} className="btn-blue min-h-12">Download CV</button>
          <button type="button" disabled className="btn-outline min-h-12 disabled:opacity-60">Contact {user.firstName}</button>
        </div>

        <h2 className="mt-2 font-heading text-lg font-bold">Skills</h2>
        <ul className="flex flex-wrap gap-2.5">
          {skills.map((s) => <li key={s} className="rounded-full border border-line bg-white px-4 py-2 text-base">{s}</li>)}
        </ul>

        <h2 className="mt-2 font-heading text-lg font-bold">Projects</h2>
        <ul className="flex flex-col gap-3">
          {projects.map((p) => (
            <li key={p.title} className="card flex items-center gap-3.5 rounded-[18px]">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sky text-brand" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18M8 17v-5M13 17V8M18 17v-9" /></svg>
              </span>
              <span>
                <span className="block text-lg font-semibold">{p.title}</span>
                <span className="block text-base text-muted">{p.skills}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-center text-[15px] text-muted">Portfolio made with Skillstair</p>
      </div>
    </div>
  )
}
