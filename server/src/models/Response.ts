import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IResponse extends Document {
  attemptId: Types.ObjectId;
  questionId: Types.ObjectId;
  selectedAnswer: string | null;
  isVisited: boolean;
  isMarkedForReview: boolean;
  revision: number;
  savedAt: Date;
}

const responseSchema = new Schema<IResponse>({
  attemptId: { type: Schema.Types.ObjectId, ref: 'Attempt', required: true },
  questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
  selectedAnswer: { type: String, default: null },
  isVisited: { type: Boolean, default: false },
  isMarkedForReview: { type: Boolean, default: false },
  revision: { type: Number, default: 1 },
  savedAt: { type: Date, default: Date.now },
});

responseSchema.index({ attemptId: 1, questionId: 1 }, { unique: true });

export const Response = mongoose.model<IResponse>('Response', responseSchema);
