import Link from 'next/link';
import { ArrowRight, BookOpen, Check, Globe, GraduationCap } from 'lucide-react';
export default function Home() {
  return (
    <main className="landing">
      <nav className="landing-nav">
        <Link href="/" className="brand">
          <GraduationCap /> Einbürgerung
          <span className="brand-dot" />
        </Link>
        <Link href="/sign-in" className="button secondary">
          Sign in <ArrowRight size={16} />
        </Link>
      </nav>
      <section className="hero">
        <div>
          <p className="eyebrow">
            <span className="status-dot" /> YOUR NEXT CHAPTER STARTS HERE
          </p>
          <h1>
            Feel at home.
            <br />
            <em>Be ready.</em>
          </h1>
          <p className="hero-copy">
            A calmer way to prepare for the German citizenship test. Learn at your pace, understand
            every question, and walk into your exam with confidence.
          </p>
          <Link className="button" href="/sign-up">
            Start learning <ArrowRight size={18} />
          </Link>
          <p className="micro">
            <Check size={14} /> All 16 Bundesländer <span>·</span> English study translations
          </p>
        </div>
        <div className="hero-card">
          <div className="card-kicker">
            <BookOpen size={18} />
            <span>ONE QUESTION CLOSER</span>
            <span className="pill">Learning</span>
          </div>
          <div className="hero-card-inner">
            <span className="eyebrow">QUESTION 006 · GERMANY</span>
            <h2 lang="de">Wie heißt die deutsche Verfassung?</h2>
            <p className="translation" lang="en">
              What is the German constitution called?
            </p>
            <div className="sample-answer">
              <span>A</span>
              <div>
                Volksgesetz<small>People&apos;s Law</small>
              </div>
            </div>
            <div className="sample-answer">
              <span>B</span>
              <div>
                Bundesgesetz<small>Federal Law</small>
              </div>
            </div>
            <div className="sample-answer">
              <span>C</span>
              <div>
                Deutsches Gesetz<small>German Law</small>
              </div>
            </div>
            <div className="sample-answer success">
              <span>D</span>
              <div>
                Grundgesetz<small>Basic Law</small>
              </div>
              <Check size={18} />
            </div>
            <p className="micro">
              <Globe size={15} /> Understand the meaning. Remember the answer.
            </p>
          </div>
        </div>
      </section>
      <div className="landing-stats">
        <div>
          <strong>310</strong>
          <span>questions for your state</span>
        </div>
        <div>
          <strong>33</strong>
          <span>questions in an exam</span>
        </div>
        <div>
          <strong>60 min</strong>
          <span>to put it into practice</span>
        </div>
      </div>
      <footer>
        Independent practice for the Einbürgerungstest · May 2025 question catalog · English
        translations are study aids.
      </footer>
    </main>
  );
}
