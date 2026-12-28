import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { buttonPrimary, buttonSecondary, cx } from '@/components/ui';
import { COPY, type Lang } from './landing-copy';
import reportShot from '../../public/screens/report.png';
import dashboardShot from '../../public/screens/dashboard.png';

type Props = { searchParams: Promise<{ lang?: string; demo?: string }> };

const parseLang = (value?: string): Lang => (value === 'en' ? 'en' : 'pl');

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = COPY[parseLang((await searchParams).lang)];
  return { title: { absolute: `DVI ServiceBook: ${t.title}` }, description: t.lead };
}

/** Plain HTML form: works without client-side JavaScript. */
function DemoForm({ view, lang, label, className }: { view: string; lang: Lang; label: string; className: string }) {
  return (
    <form action="/api/auth/demo" method="post">
      <input type="hidden" name="view" value={view} />
      <input type="hidden" name="lang" value={lang} />
      <button className={cx(className, 'w-full sm:w-auto')}>{label}</button>
    </form>
  );
}

export default async function LandingPage({ searchParams }: Props) {
  const params = await searchParams;
  const lang = parseLang(params.lang);
  const t = COPY[lang];

  return (
    <div lang={lang} className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <span className="text-lg font-bold tracking-tight">DVI ServiceBook</span>
        <nav className="flex items-center gap-1 text-sm font-medium text-slate-600">
          <Link href={lang === 'pl' ? '/?lang=en' : '/'} className="rounded-lg px-3 py-2.5 hover:bg-slate-100">
            {t.other}
          </Link>
          <Link href="/login" className="rounded-lg px-3 py-2.5 hover:bg-slate-100">
            {t.signIn}
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-8 lg:grid-cols-[1fr_1.05fr] lg:pt-12">
          <div>
            <h1 className="text-balance text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">{t.title}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">{t.lead}</p>
            {params.demo === 'error' && (
              <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
                {t.demoError}
              </p>
            )}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <DemoForm view="shop" lang={lang} label={t.openDemo} className={buttonPrimary} />
              <DemoForm view="report" lang={lang} label={t.openReport} className={buttonSecondary} />
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-500">{t.demoNote}</p>
          </div>

          <div className="relative overflow-hidden rounded-3xl bg-brand-900 px-6 pt-20 sm:px-10 sm:pt-24">
            <Image
              src={dashboardShot}
              alt={t.altDashboard}
              priority
              sizes="(max-width: 640px) 70vw, 420px"
              className="w-[78%] rounded-t-xl"
            />
            <Image
              src={reportShot}
              alt={t.altReport}
              priority
              sizes="(max-width: 640px) 40vw, 230px"
              className="absolute bottom-0 right-5 w-[42%] rounded-t-2xl ring-4 ring-brand-900 sm:right-8"
            />
          </div>
        </section>

        <section className="border-y border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-6xl px-5 py-14">
            <h2 className="text-2xl font-bold tracking-tight">{t.howTitle}</h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {t.steps.map(([title, text], i) => (
                <li key={title}>
                  <span aria-hidden className="text-2xl font-bold text-brand-600">{i + 1}</span>
                  <h3 className="mt-2 text-lg font-semibold">{title}</h3>
                  <p className="mt-2 leading-relaxed text-slate-600">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{t.aboutTitle}</h2>
            <p className="mt-4 max-w-xl leading-relaxed text-slate-600">{t.about}</p>
          </div>
          <div>
            <h3 className="font-semibold">{t.tech}</h3>
            <p className="mt-2 leading-relaxed text-slate-600">
              Next.js, React, TypeScript, Tailwind CSS, Prisma, PostgreSQL
            </p>
            <a
              href="https://github.com/Favkest11/DVI-servicebook"
              className="mt-3 inline-block py-1 font-semibold text-brand-600 hover:underline"
            >
              {t.code}
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
