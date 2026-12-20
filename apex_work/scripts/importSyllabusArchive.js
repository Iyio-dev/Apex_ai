import "dotenv/config";
import mongoose from "mongoose";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mergeSyllabusArchive, validateSyllabusArchive } from "../src/services/syllabusArchive.js";

const here = dirname(fileURLToPath(import.meta.url));
const suppliedArchive = process.argv.find(arg => arg.startsWith("--file="));
const archivePath = suppliedArchive ? resolve(suppliedArchive.slice("--file=".length)) : resolve(here, "../data/syllabus-archive.json");
const apply = process.argv.includes("--apply");
const replace = process.argv.includes("--replace");
const records = JSON.parse(await readFile(archivePath, "utf8"));
const { subjectCount, topicCount } = validateSyllabusArchive(records);

console.log(`Archive valid: ${subjectCount} subjects, ${topicCount} topics.`);
if (!apply) {
  console.log("Dry run only. No database connection or writes were made. Use --apply to import.");
  process.exit(0);
}
if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required for --apply.");

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  const subjects = await mergeSyllabusArchive(records, { replace });
  for (const { subject, topicCount } of subjects) {
    console.log(`${replace ? "Replaced" : "Merged"} ${subject}: ${topicCount} archive topics.`);
  }
  console.log("Syllabus archive import completed.");
} finally {
  await mongoose.disconnect();
}
