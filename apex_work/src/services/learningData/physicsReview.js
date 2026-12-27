// Narrow fallback for the common peak-speed misconception in projectile motion.
export function reviewPhysics(context, answer) {
  const prompt = [context.title, context.topic, context.question].join(" ");
  const output = answer.explanation;
  if (!/^physics\b/i.test(context.subject)
    || !/\b(projectiles?|thrown|tossed|launched|trajectory|free fall)\b/i.test(prompt)
    || !/\b(top|highest point|peak|apex|maximum height)\b/i.test(prompt + " " + output)
    || /\b(orbit|rocket|thrust|buoyancy|magnetic|electric field)\b/i.test(prompt)) return answer;

  // Preserve the given component when the learner asks a numerical follow-up.
  const question = context.question || "";
  const component = question.match(/\bhorizontal (?:speed|velocity)(?: is| of| =)?\s+([+-]?\d{1,8}(?:\.\d{1,8})?)\s*m\/s(?![\w²^/])/i);
  const atPeak = /\b(top|highest point|peak|apex|maximum height)\b/i;
  const previous = context.history?.at(-1);
  const peakQuestion = atPeak.test(question) ||
    (/\bthere\b/i.test(question) && atPeak.test(previous?.question || ""));
  if (component && peakQuestion && /\bspeed\b/i.test(question) &&
      !/\b(drag|resistance|range|time|angle|energy|before|after)\b/i.test(question)) {
    const speed = Math.abs(Number(component[1]));
    return {
      explanation: "At the highest point, vertical velocity is zero. Without air resistance, horizontal velocity stays constant. The speed is therefore \\(v = \\sqrt{v_x^2 + 0^2} = |v_x| = " + speed + "\\,\\mathrm{m/s}\\). Near Earth, acceleration is still \\(9.8\\,\\mathrm{m/s^2}\\) downward because gravity keeps acting.",
      check: "What would the speed at the top be for a straight upward throw?"
    };
  }

  const zero = /(?<!vertical )(?<!vertical component of )\b(?:speed|velocity|acceleration|gravity)\s+(?:is|becomes|equals|reaches|drops to|goes to|will be|=)\s+(?:momentarily |briefly |instantaneously )?(?:zero|0(?![.\d]))\b/i;
  const stops = /\b(?:projectile|ball|object|it|gravity) (?:momentarily )?(?:stops|comes to rest|vanishes)\b/i;
  if (!zero.test(output) && !stops.test(output)) return answer;
  // A vertical launch really does have zero speed. Preserve worked examples
  // and explicit comparisons unless they also claim gravity switches off.
  const vertical = /\b(straight up|vertically|vertical launch|directly upward)\b/i;
  const gravityError = /\b(gravity|acceleration)\s+(?:stops|vanishes|is zero|becomes zero|is 0\b)/i;
  if (!gravityError.test(output) && (vertical.test(context.question) ||
    (vertical.test(output) && /horizontal|sideways/i.test(output)))) return answer;
  return {
    explanation: "At the highest point, vertical velocity is zero. Gravity still pulls downward, giving an acceleration of about \\(9.8\\,\\mathrm{m/s^2}\\) near Earth. Ignoring air resistance, horizontal velocity stays constant. An angled shot still moves sideways, so its speed is \\(|v_x|\\). A ball thrown straight up has no sideways motion, so its speed is zero for that instant.",
    check: "Which component of velocity changes direction at the highest point?"
  };
}
