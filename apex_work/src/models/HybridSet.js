import mongoose from "mongoose";

const { Schema } = mongoose;
const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, required: true },
    programme: { type: String, required: true },
    requestId: { type: String, required: true },
    sequence: { type: Number, required: true },
    // Phase 3 standalone sets have no attempt. Store answers alongside the
    // private snapshot so starting and finalising each require a single write.
    attempt: {
      type: new Schema(
        {
          topic: { type: String, required: true },
          state: {
            type: String,
            enum: ["active", "submitted", "withdrawn"],
            required: true,
          },
          revision: { type: Number, default: 0 },
          answers: { type: [Number], required: true },
          submittedAt: Date,
          score: Number,
        },
        { _id: false },
      ),
      default: undefined,
      select: false,
    },
    spec: { type: Schema.Types.Mixed, required: true },
    report: { type: Schema.Types.Mixed, required: true },
    // Only this server-side snapshot carries keys, explanations and source links.
    items: { type: [Schema.Types.Mixed], select: false, required: true },
    exposures: { type: [String], select: false, required: true },
  },
  { timestamps: true, autoCreate: false, autoIndex: false },
);
schema.index({ user: 1, programme: 1, requestId: 1 }, { unique: true });
// Competing requests that read the same history cannot both consume its next slot.
schema.index({ user: 1, programme: 1, sequence: 1 }, { unique: true });
schema.index(
  { user: 1, programme: 1, "attempt.topic": 1 },
  { unique: true, partialFilterExpression: { "attempt.state": "active" } },
);
export default mongoose.model("HybridSet", schema);
