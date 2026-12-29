import {VisitChoice} from './Usage';
import { AndroidDownload } from "../components/ui/AndroidDownload";
import { BrandMark } from "../components/ui/BrandMark";
import React from "react";
import { StudentGuide } from "./StudentGuide";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Moon,
  Sun,
  Monitor,
  Sparkles,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";

const features = [
  {
    title: "Your subjects and syllabus",
    description:
      "Choose a study track and subjects, then review the syllabus topics available for your programme.",
    Icon: BookOpen,
  },
  {
    title: "Assessments and practice",
    description:
      "Try daily multiple-choice assessments and topic practice, then review your score and explanations.",
    Icon: ClipboardCheck,
  },
  {
    title: "Study plans",
    description:
      "Make your own timetable or let APEX build one from your syllabus.",
    Icon: CalendarDays,
  },
  {
    title: "Progress and AI guidance",
    description:
      "See how your scores change and get suggestions for your next session.",
    Icon: BrainCircuit,
  },
];

export function Landing() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="landing-page min-h-screen">
      <header className="landing-nav mx-auto max-w-6xl px-5 sm:px-8 py-5 flex items-center justify-between gap-3">
        <Link
          to="/welcome"
          className="flex items-center gap-2 font-black text-2xl tracking-tight landing-title"
          aria-label="APEX home"
        >
          <BrandMark size={32} />
          <span>
            APEX<span className="text-sky-500">.</span>
          </span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-2 sm:gap-4">
          <div className="landing-theme" role="group" aria-label="Appearance">
            {[["light", Sun], ["dark", Moon], ["system", Monitor]].map(
              ([value, ThemeIcon]) => (
                <button
                  key={value}
                  type="button"
                  title={`${value} mode`}
                  aria-label={`${value} mode`}
                  aria-pressed={theme === value}
                  className={theme === value ? "selected" : ""}
                  onClick={() => setTheme(value)}
                >
                  <ThemeIcon size={16} />
                </button>
              ),
            )}
          </div>
          <a href="#how-apex-works" className="landing-login text-sm font-semibold px-2 sm:px-4 py-2">
            Student guide
          </a>
          <Link to="/login" className="landing-login text-sm font-semibold px-2 sm:px-4 py-2">
            Log in
          </Link>
          <Link to="/register" className="landing-primary text-sm font-semibold px-4 py-2.5 rounded-xl">
            Create account <ArrowRight className="inline ml-1" size={15} />
          </Link>
        </nav>
      </header>

      <main>
        <section
          className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 pb-14 sm:pt-20 sm:pb-20 grid lg:grid-cols-2 gap-12 items-center"
          aria-labelledby="landing-heading"
        >
          <div>
            <div className="landing-eyebrow inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold tracking-wide">
              <Sparkles size={15} /> YOUR GUIDE TO UNIVERSITY PREPARATION
            </div>
            <h1
              id="landing-heading"
              className="landing-title text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight mt-6"
            >
              Know what to{" "}
              <span className="landing-accent">study next.</span>
            </h1>
            <p className="landing-subtitle mt-6 text-lg leading-relaxed max-w-xl">
              Preparing for JUPEB, JAMB or WAEC? Choose your subjects, plan your week and practise with daily questions. Check your answers to see which topics need another look.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link to="/register" className="landing-primary px-6 py-3.5 rounded-xl font-semibold">
                Create your account <ArrowRight size={18} className="inline ml-2" />
              </Link>
              <a href="#how-apex-works" className="landing-outline px-6 py-3.5 rounded-xl font-semibold">
                <BookOpen size={17} className="inline mr-2" aria-hidden="true" /> Read the setup guide
              </a>
              <div id="android-download" className="scroll-mt-24" tabIndex={-1}>
                <AndroidDownload className="landing-outline inline-block px-6 py-3.5 rounded-xl font-semibold" />
              </div>
            </div>
            <p className="landing-subtitle text-sm mt-5">
              Android beta · Debug-signed · Internet required. If Android reports a signature conflict, you may need to reinstall.
            </p>
          </div>

          <div className="landing-preview rounded-3xl p-5 sm:p-7" aria-label="Illustrative APEX workspace preview">
            <div className="flex items-center justify-between mb-7">
              <div className="flex gap-2 items-center font-bold landing-title">
                <GraduationCap className="text-sky-500" /> Your study workspace
              </div>
              <span className="landing-pill text-xs px-3 py-1.5 rounded-full">Preview</span>
            </div>
            <div className="landing-preview-card p-5 rounded-2xl mb-4">
              <div className="landing-subtitle text-xs font-semibold uppercase tracking-wider">
                Example
              </div>
              <div className="landing-title text-2xl font-bold mt-2">
                Today’s plan: revise quadratic equations.
              </div>
              <p className="landing-subtitle text-sm mt-2">
                Spend 20 minutes solving questions, then check your mistakes.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {features.map(({ Icon: FeatureIcon, title, description }) => (
                <div key={title} className="landing-preview-card rounded-2xl p-4">
                  <FeatureIcon size={22} className="text-sky-500 mb-3" />
                  <div className="landing-title font-bold text-sm">{title}</div>
                  <div className="landing-subtitle text-xs mt-1">{description}</div>
                </div>
              ))}
            </div>
          </div>
        </section>


        <StudentGuide />

        <section id="study-tracks" className="max-w-6xl mx-auto px-5 sm:px-8 py-14 scroll-mt-8">
          <div className="max-w-3xl">
            <div className="landing-accent font-bold text-sm uppercase tracking-widest">Choose your track</div>
            <h2 className="landing-title text-3xl sm:text-4xl font-extrabold mt-3">
              Which exam are you preparing for?
            </h2>
            <p className="landing-subtitle mt-4 leading-relaxed">
              Your programme and subjects determine which topics appear in your syllabus.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-4 mt-8">
            <article className="landing-preview-card rounded-2xl p-6">
              <div className="landing-pill inline-flex rounded-full px-3 py-1.5 text-xs font-bold">
                JUPEB
              </div>
              <h3 className="landing-title text-xl font-bold mt-4">For JUPEB students</h3>
              <p className="landing-subtitle mt-2 leading-relaxed">
                Explore your syllabus, rate your understanding and build a revision plan around the topics you find difficult.
              </p>
              <Link to="/register" className="workspace-link mt-4">
                Set up a JUPEB profile <ArrowRight size={15} />
              </Link>
            </article>
            <article className="landing-preview-card rounded-2xl p-6">
              <div className="landing-pill inline-flex rounded-full px-3 py-1.5 text-xs font-bold">
                JAMB / WAEC
              </div>
              <h3 className="landing-title text-xl font-bold mt-4">For JAMB and WAEC students</h3>
              <p className="landing-subtitle mt-2 leading-relaxed">
                JAMB and WAEC share a syllabus on APEX. Select your subjects to see topics and practise questions.
              </p>
              <Link to="/register" className="workspace-link mt-4">
                Set up a JAMB / WAEC profile <ArrowRight size={15} />
              </Link>
            </article>
          </div>
        </section>

        <section id="study-tools" className="max-w-6xl mx-auto px-5 sm:px-8 py-14 scroll-mt-8">
          <div className="max-w-3xl">
            <div className="landing-accent font-bold text-sm uppercase tracking-widest">What you can do</div>
            <h2 className="landing-title text-3xl sm:text-4xl font-extrabold mt-3">
              Study tools
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
            {features.map(({ Icon: FeatureIcon, title, description }) => (
              <article key={title} className="landing-preview-card rounded-2xl p-5">
                <FeatureIcon size={24} className="text-sky-500 mb-4" />
                <h3 className="landing-title font-bold">{title}</h3>
                <p className="landing-subtitle text-sm mt-2 leading-relaxed">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="questions" className="max-w-6xl mx-auto px-5 sm:px-8 py-14 scroll-mt-8">
          <div className="max-w-3xl">
            <div className="landing-accent font-bold text-sm uppercase tracking-widest">Before you begin</div>
            <h2 className="landing-title text-3xl sm:text-4xl font-extrabold mt-3">
              Common questions
            </h2>
          </div>
          <div className="grid md:grid-cols-2 gap-x-8 gap-y-6 mt-8">
            <article>
              <h3 className="landing-title font-bold">Who is APEX for?</h3>
              <p className="landing-subtitle mt-2 leading-relaxed">
                APEX supports JUPEB, JAMB and WAEC students.
              </p>
            </article>
            <article>
              <h3 className="landing-title font-bold">Can I read the guide before signing up?</h3>
              <p className="landing-subtitle mt-2 leading-relaxed">
                Yes. <a className="underline" href="#how-apex-works">Read the student guide</a> here. You’ll need an account to save your subjects, plans and results.
              </p>
            </article>
            <article>
              <h3 className="landing-title font-bold">Does APEX guarantee exam results?</h3>
              <p className="landing-subtitle mt-2 leading-relaxed">
                No. APEX helps you practise and track your progress, but it can’t predict your exam score.
              </p>
            </article>
            <article>
              <h3 className="landing-title font-bold">Can I use APEX on Android?</h3>
              <p className="landing-subtitle mt-2 leading-relaxed">
                Yes. Use your browser or download the Android beta from this page. You’ll need internet access to study.
              </p>
            </article>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
          <div className="landing-cta text-center rounded-3xl px-6 py-12 sm:py-16">
            <CheckCircle2 size={30} className="text-sky-500 mx-auto" />
            <h2 className="landing-title text-3xl sm:text-4xl font-extrabold mt-4">
              Ready to plan your week?
            </h2>
            <p className="landing-subtitle mt-3 mb-7">
              Choose your subjects and set aside time for your first session.
            </p>
            <Link to="/register" className="landing-primary inline-block px-7 py-3.5 rounded-xl font-semibold">
              Create your account <ArrowRight size={17} className="inline ml-2" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer py-7 px-5 text-sm">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span>© {new Date().getFullYear()} APEX AI</span>
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-2">
            <a href="#how-apex-works">Student guide</a>
            <a href="#study-tracks">Study tracks</a>
            <a href="#study-tools">Study tools</a>
            <a href="#questions">Questions</a>
            <Link to="/login">Log in</Link>
            <Link to="/register">Create account</Link>
          </nav>
        </div>
        <VisitChoice/>
      </footer>
    </div>
  );
}
