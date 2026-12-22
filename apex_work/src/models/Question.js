import mongoose from "mongoose";
const { Schema } = mongoose;
export const levels = [
  "remember",
  "understand",
  "apply",
  "analyse",
  "evaluate",
];
export const difficulties = ["easy", "medium", "hard", "extreme"];
export const origins = [
  "unknown",
  "manual",
  "ai_generated",
  "past_question",
  "adapted",
];
export const states = ["pending", "approved", "rejected", "revoked"];
const classification = new Schema(
  {
    programme: { type: String, enum: ["oau_jupeb", "jamb_waec"] },
    subtopic: Schema.Types.ObjectId,
    objective: String,
    bloom: { type: String, enum: levels },
    family: String,
    seconds: Number,
    origin: { type: String, enum: origins },
    exam: { type: String, enum: ["JUPEB", "JAMB", "WAEC"] },
    year: Number,
    paper: String,
    number: String,
    reference: String,
  },
  { _id: false },
);
const schema = new Schema(
  {
    subject: { type: String, required: true },
    topic: { type: Schema.Types.ObjectId, required: true },
    text: { type: String, required: true },
    options: [String],
    correctAnswer: { type: String, required: true, select: false },
    explanation: { type: String, default: "", select: false },
    learningSourceKey: { type: String, select: false },
    difficulty: { type: String, enum: difficulties, default: "medium" },
    // Absent status identifies pre-upgrade questions. No migration on read.
    status: { type: String, enum: states },
    metadata: { type: classification, select: false },
    stemKey: { type: String, select: false },
    paperKey: { type: String, select: false },
    decision: {
      type: new Schema(
        {
          actor: Schema.Types.ObjectId,
          at: Date,
          note: String,
          confirmed: Boolean,
        },
        { _id: false },
      ),
      select: false,
    },
    history: { type: [Schema.Types.Mixed], default: undefined, select: false },
  },
  { timestamps: true, optimisticConcurrency: true },
);
for (const field of ["learningSourceKey", "stemKey", "paperKey"])
  schema.index({ [field]: 1 }, { unique: true, sparse: true });
schema.index({ topic: 1, status: 1 });
export default mongoose.model("Question", schema);
