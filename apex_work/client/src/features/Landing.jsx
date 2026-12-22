import { AndroidDownload } from "../components/ui/AndroidDownload";
import { BrandMark } from "../components/ui/BrandMark";
import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  Moon,
  Play,
  Sun,
  Monitor,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";

const steps = [
  {
    title: "Choose your study track",
    subtitle: "Set up your academic profile.",
    detail:
      "Pick OAU JUPEB or JAMB / WAEC, then choose your subjects.",
    Icon: UserRound,
    label: "01 / Set up",
  },
  {
    title: "See what needs attention",
    subtitle: "Find topics to revise.",
    detail:
      "Try a few questions and check which ones you missed.",
    Icon: ClipboardCheck,
    label: "02 / Review",
  },
  {
    title: "Plan your next session",
    subtitle: "Decide what to study and when.",
    detail:
      "Choose a topic and a day you’re free. APEX fits the session into your schedule.",
    Icon: CalendarDays,
    label: "03 / Plan",
  },
  {
    title: "Get study advice",
    subtitle: "Ask what to change.",
    detail:
      "Answer five questions about how you study. APEX uses your answers and recent results to suggest what to try next.",
    Icon: BrainCircuit,
    label: "04 / Improve",
  },
];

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
  const [active, setActive] = useState(0);
  const { theme, setTheme } = useTheme();
  const current = steps[active];
  const Icon = current.Icon;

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
            How it works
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
              <Sparkles size={15} /> FOR JUPEB, JAMB AND WAEC STUDENTS
            </div>
            <h1
              id="landing-heading"
              className="landing-title text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight mt-6"
            >
              Know what to{" "}
              <span className="landing-accent">study next.</span>
            </h1>
            <p className="landing-subtitle mt-6 text-lg leading-relaxed max-w-xl">
              Choose your subjects, plan your week and practise with daily questions. Check your answers to see which topics need another look.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link to="/register" className="landing-primary px-6 py-3.5 rounded-xl font-semibold">
                Create your account <ArrowRight size={18} className="inline ml-2" />
              </Link>
              <a href="#how-apex-works" className="landing-outline px-6 py-3.5 rounded-xl font-semibold">
                <Play size={16} className="inline mr-2" /> See how APEX works
              </a>
              <AndroidDownload className="landing-outline px-6 py-3.5 rounded-xl font-semibold" />
            </div>
            <p className="landing-subtitle text-sm mt-5">
              Android beta v1.0.0 (debug-signed). An internet connection is required.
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
                OAU JUPEB
              </div>
              <h3 className="landing-title text-xl font-bold mt-4">For OAU JUPEB students</h3>
              <p className="landing-subtitle mt-2 leading-relaxed">
                Follow the topics your lecturers have covered, rate your understanding and plan your revision.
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

        <section id="how-apex-works" className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-20 scroll-mt-8">
          <div className="text-center max-w-2xl mx-auto">
            <div className="landing-accent font-bold text-sm uppercase tracking-widest">A quick walkthrough</div>
            <h2 className="landing-title text-3xl sm:text-4xl font-extrabold mt-3">
              See how APEX works
            </h2>
            <p className="landing-subtitle mt-4">
              Select a step to see how it works.
            </p>
          </div>
          <div className="landing-walkthrough mt-10 rounded-3xl p-5 sm:p-8 grid md:grid-cols-[.9fr_1.1fr] gap-8 items-center">
            <div className="flex flex-col gap-2" role="tablist" aria-label="Walkthrough steps">
              {steps.map((step, i) => (
                <button
                  key={step.title}
                  type="button"
                  role="tab"
                  aria-selected={active === i}
                  aria-controls="walkthrough-panel"
                  id={`walkthrough-tab-${i + 1}`}
                  onClick={() => setActive(i)}
                  className={`landing-step text-left rounded-2xl px-4 py-4 flex items-center gap-4 ${active === i ? "active" : ""}`}
                >
                  <span className="landing-step-number text-sm font-bold">{String(i + 1).padStart(2, "0")}</span>
                  <span>
                    <span className="block font-semibold">{step.title}</span>
                    <span className="landing-subtitle text-xs block mt-1">{step.subtitle}</span>
                  </span>
                </button>
              ))}
            </div>
            <div
              id="walkthrough-panel"
              className="landing-demo-card rounded-3xl p-6 sm:p-9 min-h-[315px] flex flex-col justify-between"
              role="tabpanel"
              aria-labelledby={`walkthrough-tab-${active + 1}`}
              tabIndex={0}
            >
              <div>
                <span className="landing-pill inline-flex text-xs font-bold rounded-full px-3 py-1.5">{current.label}</span>
                <div className="landing-demo-icon mt-7 w-16 h-16 rounded-2xl grid place-items-center">
                  <Icon size={31} />
                </div>
                <h3 className="landing-title text-2xl font-extrabold mt-5">{current.title}</h3>
                <p className="landing-subtitle mt-3 leading-relaxed">{current.detail}</p>
              </div>
              <div className="flex justify-between items-center mt-8">
                <span className="landing-subtitle text-sm">{active + 1} of {steps.length}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="landing-arrow"
                    aria-label="Previous walkthrough step"
                    onClick={() => setActive((active + steps.length - 1) % steps.length)}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    className="landing-arrow"
                    aria-label="Next walkthrough step"
                    onClick={() => setActive((active + 1) % steps.length)}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>
            </div>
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
                APEX supports OAU JUPEB, JAMB and WAEC students.
              </p>
            </article>
            <article>
              <h3 className="landing-title font-bold">Does the walkthrough need an account?</h3>
              <p className="landing-subtitle mt-2 leading-relaxed">
                No. You only need an account to save your subjects, plans and results.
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
            <a href="#study-tracks">Study tracks</a>
            <a href="#study-tools">Study tools</a>
            <a href="#questions">Questions</a>
            <Link to="/login">Log in</Link>
            <Link to="/register">Create account</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
