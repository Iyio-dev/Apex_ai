import AppError from "../utils/AppError.js";
export function grade(questions,answers){if(!questions.length||!Array.isArray(answers)||answers.length!==questions.length||answers.some(x=>!Number.isInteger(x)||x<0||x>3))throw new AppError("Answer every question using option 0, 1, 2 or 3",400,"INVALID_ANSWERS");return questions.reduce((n,q,i)=>n+(q.correctIndex===answers[i]?1:0),0);}
