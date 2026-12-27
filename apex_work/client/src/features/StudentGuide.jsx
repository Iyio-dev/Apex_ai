import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, BookOpen, ArrowRight } from "lucide-react";
import { MIN_SUBJECTS, MAX_SUBJECTS } from "../lib/subjectPolicy";
import "./StudentGuide.css";

const chapters = [
  {
    id: "guide-account", label: "Your account", title: "Create your account",
    steps: [
      <>Select <Link to="/register">Create account</Link>. Enter your full name and an email address you can use each time you sign in.</>,
      <>Choose a unique password with at least eight characters. Type it again in <strong>Confirm password</strong>. If the two entries don’t match, use <strong>Show password</strong> somewhere private to check them.</>,
      <>Select <strong>Create account</strong>. Once registration succeeds, APEX opens your dashboard. If you’ve registered before, <Link to="/login">log in</Link> with the same email and password.</>,
    ],
    tip: <>You can start in your browser. Downloading the Android app is optional.</>,
  },
  {
    id: "guide-profile", label: "Academic profile", title: "Tell APEX what you’re studying",
    steps: [
      <>On your dashboard, tap your initial at the top right or open <strong>Academic profile</strong> from the menu. On a phone, tap <strong>More</strong> in the bottom bar to find the full menu.</>,
      <>Choose <strong>OAU JUPEB</strong> if you’re following the OAU JUPEB programme. For either JAMB or WAEC, choose <strong>JAMB / WAEC</strong>. Both exams use the same topic list in APEX.</>,
      <>Select <strong>{MIN_SUBJECTS} or {MAX_SUBJECTS} subjects</strong> from the list. Once you’ve chosen enough subjects, look through the topics under <strong>Strong topics</strong> and <strong>Weak topics</strong>. Mark the ones you know well and the ones you want to practise.</>,
      <>Enter an <strong>Academic goal</strong> and the number of <strong>Study hours per week</strong> you can realistically spare. Select <strong>Save academic profile</strong> and look for “Profile saved.”</>,
    ],
    tip: <>For example, if you have 30 minutes on four evenings, enter <strong>2</strong> hours per week. A useful goal could be “Solve five quadratic equations without checking my notes by Friday.”</>,
  },
  {
    id: "guide-syllabus", label: "Syllabus", title: "Pick a topic to work on",
    steps: [
      <>Open <strong>Syllabus</strong> and choose a subject. Read the topic and its subtopics. Where objectives are listed, use them to decide what you should be able to do by the end of the session.</>,
      <>For OAU JUPEB, check what your lecturer has covered and look for upcoming topics. For JAMB / WAEC, browse the topics available for your selected subjects.</>,
      <>Use <strong>Understanding</strong> to rate yourself from 0 to 5. You can change the rating after practice. Your rating is separate from your test score.</>,
    ],
    tip: <>If a topic is missing, check the programme and subjects you saved. Some topics may not yet be available for your programme.</>,
  },
  {
    id: "guide-plan", label: "Study plans", title: "Build a timetable you can follow",
    steps: [
      <>Open <strong>Study plans</strong> or tap <strong>Plans</strong> on your phone. For a quick start, choose 3, 7, 14 or 30 days and select <strong>Create quick plan</strong>. APEX uses your saved profile to schedule sessions.</>,
      <>For more control, open <strong>Personalize a study plan</strong> instead. Choose your goal, describe what gets in your way and select topics in priority order. If you choose an example, it replaces your current answers. You can edit it before continuing.</>,
      <>Select the days you can study. Add a deadline if the form asks for one, then choose your session length and any days to avoid. Select <strong>Create my plan</strong>.</>,
      <>Check the dates, topics and minutes in your plan. If an important topic didn’t fit, give it higher priority or make more study time available.</>,
    ],
    tip: <>Preparing for a test on Friday? Put the hardest topic first, leave out days when you’re busy and keep your last free session for revision.</>,
  },
  {
    id: "guide-session", label: "Study sessions", title: "Work through today’s plan",
    steps: [
      <>Go to <strong>Overview</strong> and check <strong>Today’s schedule</strong>. When sessions are due, select <strong>View today’s sessions</strong> to open your plan.</>,
      <>Find today’s activity. Read the objectives, review the subtopics and add your own notes if needed. Use <strong>Start or resume topic test</strong> to practise that topic.</>,
      <>Update the activity status after studying. Choose <strong>completed</strong> if you finished, <strong>partial</strong> if you did some of the work or <strong>skipped</strong> if you missed it.</>,
      <>For a partial session, open <strong>Carry over remaining work</strong> and enter the minutes left. Select <strong>Find available dates</strong>, choose a day and select <strong>Confirm move</strong>. For a missed session, use <strong>Reschedule</strong>.</>,
    ],
    tip: <>If you studied for 20 minutes out of 30, carry over the remaining 10 minutes. Available dates depend on your study hours and deadline.</>,
  },
  {
    id: "guide-practice", label: "Daily practice", title: "Answer available questions and review mistakes",
    steps: [
      <>Open <strong>Daily assessment</strong> or tap <strong>Practice</strong> on your phone. Under <strong>Today’s practice</strong>, choose one answer for each question. Select <strong>Submit answers</strong> when you’re ready.</>,
      <>Check your score and read the explanations. Use <strong>Daily review history</strong> to revisit earlier assessments. You get one daily set, so return tomorrow for the next one.</>,
      <>For more practice today, open a saved plan. <strong>Practise this plan</strong> gives you one question per activity. You can also review past topics across subjects. Find these results under <strong>Topic test scores</strong>.</>,
    ],
    tip: <>Changing subjects after opening today’s assessment? Your previous results stay saved. The new selection applies to daily practice tomorrow.</>,
  },
  {
    id: "guide-progress", label: "Progress & AI", title: "Decide what to revise next",
    steps: [
      <>Open <strong>Progress</strong> to compare your topic ratings with recent assessment scores. Open <strong>Activity</strong> to find work you’ve already done. If you rated a topic highly but missed questions on it, try a new question without notes.</>,
      <>Open <strong>AI Overview</strong>. Answer five questions about your goal, obstacles, study habits, available time and the help you want. Choose an example and edit it, or write your own answer. Add specific study times if you want a timed routine.</>,
      <>Select <strong>Generate my overview</strong>. Read what to start, stop, reduce and reinforce. Pick one suggestion to try in your next session, then use your next score to judge whether it helped.</>,
    ],
    tip: <>For this overview, APEX sends your academic records and answers to Groq or Cloudflare Workers AI. Keep private information out of your answers. Check unfamiliar advice against your notes or ask a teacher.</>,
  },
  {
    id: "guide-android", label: "Android & reminders", title: "Set reminders on Android",
    steps: [
      <>Use <a href="#android-download">Download Android App</a> on this page or on your dashboard. The download is a debug-signed beta APK from GitHub. Android may ask for permission to install it. If you’re unsure about a warning, keep using APEX in your browser.</>,
      <>Open the app and sign in with your existing account. Go to <strong>Academic profile</strong>, then <strong>Study reminders</strong>. Choose a daily study time, an assessment reminder or reminders for planned sessions. Allow notifications when prompted.</>,
      <>For plan reminders, set your usual start time. On scheduled study days, APEX sets a reminder for 15 minutes before that time using your phone’s clock. Select <strong>Save reminders</strong>, then <strong>Send test notification</strong> to check delivery.</>,
    ],
    tip: <>Reminders are saved on this phone. Save them again after changing your study plan. You’ll need internet access to sign in and load study materials.</>,
  },
];

export function StudentGuide() {
  // The public page mounts after session restoration, often after the initial hash jump.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id === "how-apex-works" || id === "android-download" || chapters.some(c => c.id === id)) {
      document.getElementById(id)?.scrollIntoView();
    }
  }, []);

  return (
    <section id="how-apex-works" aria-labelledby="guide-title" tabIndex={-1}
      className="student-guide max-w-6xl mx-auto px-5 sm:px-8 py-12 scroll-mt-4">
      <p className="guide-kicker"><BookOpen size={17} aria-hidden="true" /> New to APEX?</p>
      <h2 id="guide-title" className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-3">Your first week with APEX</h2>
      <p className="mt-3 max-w-2xl leading-relaxed">Read the guide before you sign up, or jump to a step. To get started today, create your account, save your subjects and make your first plan.</p>
      <div className="guide-layout">
        <nav aria-label="Student guide contents" className="guide-index">
          {chapters.map(({ id, label }, i) => (
            <a key={id} href={"#" + id}><span>{String(i + 1).padStart(2, "0")}</span>{label}</a>
          ))}
        </nav>
        <div className="guide-body">
          {chapters.map(({ id, title, steps, tip }, i) => (
            <article key={id} id={id} tabIndex={-1} aria-labelledby={id + "-title"}>
              <p className="guide-kicker">Step {i + 1} of {chapters.length}</p>
              <h3 id={id + "-title"} className="mt-2 text-2xl font-bold tracking-tight">{title}</h3>
              <ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
              <p className="guide-note">{tip}</p>
              <a className="guide-top" href="#how-apex-works"><ArrowUp size={15} aria-hidden="true" /> Back to guide contents</a>
            </article>
          ))}
          <Link to="/register" className="landing-primary px-6 py-3 rounded-xl font-semibold">
            Create your account <ArrowRight size={17} className="ml-2" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
