import { Link } from 'react-router-dom';

const features = [
  {
    title: 'Lecture → Notes',
    desc: 'Transform recordings and documents into structured notes.',
  },
  {
    title: 'ASK ME',
    desc: 'Ask questions about your lecture and study material.',
  },
  {
    title: 'Exam Preparation',
    desc: 'Generate MCQs, short questions, long questions and viva questions.',
  },
  {
    title: 'Smart Summaries',
    desc: 'Convert lengthy lectures into understandable summaries.',
  },
  {
    title: 'Multi-Format',
    desc: 'Audio, video, PDF, DOCX, text, images and supported links.',
  },
  {
    title: 'Download Anywhere',
    desc: 'Export notes and answers into useful file formats.',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f4f7fb_0%,#e9eef5_100%)] text-ink-900 dark:bg-[linear-gradient(180deg,#171b24_0%,#12151c_100%)] dark:text-ink-50">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <div>
          <div className="font-display text-xl font-semibold tracking-tight">LECTURE TO NOTE</div>
          <div className="text-sm text-ink-500">Turn Lectures Into Knowledge.</div>
        </div>
        <div className="flex gap-2">
          <Link to="/app" className="btn-secondary">
            Open App
          </Link>
          <Link to="/app/upload" className="btn-primary">
            Start Learning
          </Link>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-y border-ink-200/70 dark:border-ink-700">
          <div
            className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1456513080880-7d93aaa2ba92?auto=format&fit=crop&w=1800&q=80')] bg-cover bg-center opacity-20 dark:opacity-10"
            aria-hidden
          />
          <div className="relative mx-auto max-w-6xl px-4 py-20 md:py-28">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">
              LECTURE TO NOTE
            </p>
            <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-tight tracking-tight md:text-6xl">
              Turn Lectures Into Knowledge.
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-ink-600 dark:text-ink-300">
              Upload your lectures, recordings, documents or links. Let AI transform them into organized
              notes, summaries, questions and personalized study material.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/app/upload" className="btn-primary">
                Start Learning
              </Link>
              <Link to="/app/tools" className="btn-secondary">
                Try ASK ME
              </Link>
            </div>
            <p className="mt-6 text-sm text-ink-500">Upload. Understand. Organize. Ask. Learn.</p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="font-display text-3xl font-semibold">How it works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              'Upload lecture or material',
              'AI extracts and understands content',
              'Structured notes are generated',
              'Ask ME helps you study and revise',
            ].map((step, i) => (
              <li key={step} className="card-surface p-5">
                <div className="text-sm font-semibold text-brand-700">Step {i + 1}</div>
                <p className="mt-2 font-medium">{step}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-8">
          <h2 className="font-display text-3xl font-semibold">Built for serious studying</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <article key={f.title} className="card-surface p-5">
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">{f.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="card-surface p-8">
            <h2 className="font-display text-3xl font-semibold">ASK ME</h2>
            <p className="mt-3 max-w-2xl text-ink-600 dark:text-ink-300">
              A source-aware academic assistant. It prioritizes your uploaded material, distinguishes
              lecture content from general knowledge, and helps you prepare for exams without inventing
              citations.
            </p>
            <Link to="/app/tools" className="btn-primary mt-6 inline-flex">
              Open ASK ME
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-8 pb-20">
          <h2 className="font-display text-3xl font-semibold">Privacy & Data</h2>
          <ul className="mt-6 space-y-2 text-ink-600 dark:text-ink-300">
            <li>Raw uploads are temporary and deleted after processing.</li>
            <li>Processed knowledge, notes, and chat remain in your session.</li>
            <li>Deleting a raw file never destroys your study context.</li>
            <li>You can delete any session from History at any time.</li>
          </ul>
          <div className="mt-8">
            <Link to="/app" className="btn-primary">
              Start Learning
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
