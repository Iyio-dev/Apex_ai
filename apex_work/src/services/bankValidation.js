import { z } from "zod";
import { createHash } from "node:crypto";
import { levels, difficulties, origins, states } from "../models/Question.js";
import { programmeKey } from "./programmePolicy.js";

export const id = z.string().regex(/^[a-f0-9]{24}$/);
const str = (max) => z.string().trim().min(1).max(max);
const norm = (x) => String(x).normalize("NFC").trim().replace(/\s+/gu, " ");
export const digest = (data) =>
  createHash("sha256").update(JSON.stringify(data)).digest("hex");
export const stemKey = (q) => digest([String(q.topic), norm(q.text)]);
export const paperKey = (m, subject) =>
  m?.origin === "past_question"
    ? digest([
        subject,
        m.exam,
        m.year,
        norm(m.paper).toLowerCase(),
        norm(m.number).toLowerCase(),
      ])
    : undefined;
export const basic = z
  .object({
    subject: str(100),
    topic: id,
    text: str(4000),
    options: z.array(str(1500)).length(4),
    correctAnswer: str(1500),
    explanation: str(6000),
    difficulty: z.enum(difficulties).default("medium"),
  })
  .strict();
export function checkOptions(q, ctx) {
  if (new Set(q.options.map(norm)).size !== 4)
    ctx.addIssue({
      code: "custom",
      path: ["options"],
      message: "Provide four different answers.",
    });
  if (!q.options.includes(q.correctAnswer))
    ctx.addIssue({
      code: "custom",
      path: ["correctAnswer"],
      message: "Use the exact text of one answer.",
    });
}
export const manual = basic.superRefine(checkOptions);
export const suggestion = z
  .object({
    bloom: z.enum(levels),
    difficulty: z.enum(difficulties),
    seconds: z.number().int().min(5).max(7200),
  })
  .strict();
export const metadata = z
  .object({
    programme: z.enum(["oau_jupeb", "jamb_waec"]),
    subtopic: id,
    objective: str(2000),
    bloom: z.enum(levels),
    family: str(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    seconds: suggestion.shape.seconds,
    origin: z.enum(origins),
    reference: str(500).optional(),
    exam: z.enum(["JUPEB", "JAMB", "WAEC"]).optional(),
    year: z
      .number()
      .int()
      .min(1900)
      .max(new Date().getUTCFullYear())
      .optional(),
    paper: str(120).optional(),
    number: str(40).optional(),
  })
  .strict()
  .superRefine((m, ctx) => {
    const problem = (message) => ctx.addIssue({ code: "custom", message });
    if (m.origin === "unknown")
      problem("Verify the origin before classification.");
    if (m.origin === "past_question") {
      if (!m.exam || !m.year || !m.paper || !m.number || !m.reference)
        problem(
          "Provide exam, year, paper including subject, number and source reference.",
        );
      if ((m.programme === "oau_jupeb") !== (m.exam === "JUPEB"))
        problem("Exam does not match programme.");
    } else if (m.exam || m.year || m.paper || m.number)
      problem("Only authentic past questions may carry original exam fields.");
    if (m.origin === "adapted" && !m.reference)
      problem("Provide the source used for adaptation.");
  });
export const item = basic.extend({ metadata }).superRefine(checkOptions);
export function mismatch(q, syllabus) {
  const m = q.metadata;
  const topic = syllabus?.topics.find((t) => String(t._id) === String(q.topic));
  if (
    !topic ||
    syllabus.subject !== q.subject ||
    programmeKey(syllabus.programme) !== m.programme
  )
    return "Check programme, subject and topic.";
  const sub = topic.subtopics.find((s) => String(s._id) === String(m.subtopic));
  if (!sub) return "Choose a subtopic under this topic.";
  if (
    ![...topic.objectives, ...sub.objectives].some(
      (x) => x.trim() === m.objective,
    )
  )
    return "Select an existing topic or subtopic objective.";
}
export const batch = z
  .object({
    rows: z.array(z.unknown()).min(1).max(50),
    preview: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .strict();
export const review = z
  .object({
    items: z
      .array(
        z
          .object({
            id,
            version: z.number().int().nonnegative(),
            metadata: metadata.optional(),
            difficulty: z.enum(difficulties).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(50),
    action: z.enum(["approve", "reject", "revoke", "resubmit"]),
    note: str(500).optional(),
    confirmed: z.boolean().default(false),
  })
  .strict()
  .refine(
    (x) =>
      x.action === "approve"
        ? x.confirmed
        : x.action === "resubmit" || !!x.note,
    "Confirm all checks or provide a reason.",
  );
export const query = z
  .object({
    topic: id.optional(),
    status: z.enum([...states, "legacy"]).optional(),
    offset: z.coerce.number().int().min(0).max(100000).default(0),
  })
  .strict();
