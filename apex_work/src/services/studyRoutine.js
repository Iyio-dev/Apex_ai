// Keep the time arithmetic outside the language model.
export function studyRoutine(answers, advice) {
  const slots = answers.sessions?.length ? answers.sessions : namedSessions(answers.availableTime);
  if (!slots.length) return [];
  const percentage = answers.goal.match(/\b(100|[1-9]?\d)\s*%/);
  const threshold = percentage ? Math.ceil(Number(percentage[1]) / 10) : null;
  return slots.map(({day, minutes, focus}, index) => {
    const review = Math.floor(minutes / 5);
    const check = Math.floor(minutes / 3);
    const practice = minutes - review - check;
    const target = threshold && check >= 10 && index === slots.length - 1
      ? `Try 10 short questions. Aim for ${threshold}/10. If below target, redo missed problems with worked solutions.`
      : 'Solve one new problem unaided. If you miss it, check the first incorrect step and retry.';
    const topic = focus || (index ? "Review mistakes and test yourself" : advice.start[0].action);
    return `${day} · ${minutes} min · ${topic} — ${review} min recall, ${practice} min worked practice, ${check} min self-check. ${target}`;
  });
}

// Accept a shared duration only for unambiguous lists such as "Monday and Wednesday only, 45 minutes each".
function namedSessions(text) {
  const days = "Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday";
  const list = text.match(new RegExp(`^((?:${days})(?:\\s+(?:\\d{1,2}\\s+[a-z]+\\s+)?and\\s+(?:${days}))(?:\\s+\\d{1,2}\\s+[a-z]+)?)(?: only)?[, ]+([0-9]+)[ -]*min(?:utes?)? each\\b`, "i"));
  if (!list) return [];
  const minutes = Number(list[2]);
  if (minutes < 15 || minutes > 240) return [];
  return list[1].split(/\s+and\s+/i).map(day=>({day,minutes}));
}
