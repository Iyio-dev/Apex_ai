import { mathFormat } from "./questionMathFormat.js";
import {completeAI} from "./aiRouter.js";


import {rateLimitError} from "../utils/aiFailure.js";
import { z } from "zod";
import AppError from "../utils/AppError.js";

// Expected structure used by the APEX frontend.
const analysisSchema = z.object({
  currentPosition: z.string(),
  difficulties: z.array(z.string()),
  weakAreas: z.array(z.string()),
  priorities: z.array(z.string()),
  missingInformation: z.array(z.string()),
}).strict();

function buildPrompt(data) {
  return `
Analyze the student's progress in their selected programme.

Student information:
${JSON.stringify(data)}

Your task:
1. Explain the student's current academic position.
2. Identify difficulties supported by the data.
3. Identify weak academic areas.
4. Recommend the most important academic priorities.
5. Identify information missing from the student's profile.

IMPORTANT RESPONSE RULES:

Return ONLY one JSON object with EXACTLY these fields:

{
  "currentPosition": "string",
  "difficulties": ["string"],
  "weakAreas": ["string"],
  "priorities": ["string"],
  "missingInformation": ["string"]
}

All five fields are required.

Rules:
- currentPosition must be a string.
- difficulties must be an array of strings.
- weakAreas must be an array of strings.
- priorities must be an array of strings.
- missingInformation must be an array of strings.
- Use [] when a list has no findings.
- Never rename or omit a field.
- Do not include additional fields.
- Do not wrap the JSON inside another object.
- Do not invent student data. Practice evidence is observed recent performance; small samples do not prove mastery.
- Keep recommendations practical and relevant to the supplied programme and subjects. Limit each list to 3 short entries, and currentPosition to 2 sentences.
`;
}

function logInvalidResponse(parsed, issues) {
  if (process.env.NODE_ENV === "production") {
    return;
  }

  console.error("AI response validation failed", {
    keys:
      parsed && typeof parsed === "object"
        ? Object.keys(parsed)
        : [],
    issues: issues.map((issue) => ({
      path: issue.path.join("."),
      code: issue.code,
      expected: issue.expected,
    })),
  });
}

export const analyzeAcademicProfile = async (data) => {

  let completion;

  try {
    completion = await completeAI("analysis",4000,[
        {
          role: "system",
          content: `
You are APEX, an academic analysis assistant
for students studying the programme and subjects in their academic profile.

You must return valid JSON only.

The response must contain:
currentPosition,
difficulties,
weakAreas,
priorities,
missingInformation.

currentPosition is a string.
All other fields are arrays of strings.

Do not include extra properties.
Do not invent facts.
${mathFormat}
`,
        },
        {
          role: "user",
          content: buildPrompt(data),
        },
      ], parsed=>analysisSchema.safeParse(parsed).success);
  } catch (error) {
    console.error("AI API request failed", {
      status: error.status,

    });

    if (error.code === "AI_NOT_CONFIGURED") throw error;
    if (error.status === 429) {
      throw rateLimitError(error);
    }

    if (error.status === 401 || error.status === 403) {
      throw new AppError(
        "AI provider authentication failed.",
        502,
        "AI_AUTH_FAILED"
      );
    }

    throw new AppError(
      "Academic analysis provider temporarily unavailable.",
      502,
      "AI_PROVIDER_UNAVAILABLE"
    );
  }

  const choice = completion.choices?.[0];
  const content = choice?.message?.content;

  if (!content || choice.finish_reason === "length") {
    throw new AppError(
      "AI returned an empty or incomplete response.",
      502,
      "AI_INVALID_RESPONSE"
    );
  }

  let parsed;

  try {
    parsed = JSON.parse(content);
  } catch {
    throw new AppError(
      "AI returned invalid JSON.",
      502,
      "AI_INVALID_RESPONSE"
    );
  }

  const result = analysisSchema.safeParse(parsed);

  if (!result.success) {
    logInvalidResponse(parsed, result.error.issues);

    throw new AppError(
      "AI response does not match the required structure.",
      502,
      "AI_INVALID_RESPONSE"
    );
  }

  return result.data;
};
