import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category: { type: String, enum: ['profile','plans','assessment','progress','analysis'], required: true },
  title: { type: String, required: true, maxlength: 100 },
  detail: { type: String, maxlength: 180, default: '' },
  destination: { type: String, enum: ['/profile','/plans','/assessment','/progress','/analysis'], required: true },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });
schema.index({ user: 1, createdAt: -1, _id: -1 });
schema.index({ user: 1, category: 1, createdAt: -1, _id: -1 });
export default mongoose.model('Activity', schema);
