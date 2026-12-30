import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED';

export interface IAttempt extends Document {
  examinationId: Types.ObjectId;
  examinationVersion: number;
  studentId: Types.ObjectId;
  attemptNumber: number;
  startedAt: Date;
  expiresAt: Date;
  submittedAt?: Date;
  currentQuestion: number;
  status: AttemptStatus;
  lastHeartbeat: Date;
  lastSavedAt: Date;
}

const attemptSchema = new Schema<IAttempt>({
  examinationId: { type: Schema.Types.ObjectId, ref: 'Examination', required: true },
  examinationVersion: { type: Number, required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  attemptNumber: { type: Number, required: true, default: 1 },
  startedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  submittedAt: { type: Date },
  currentQuestion: { type: Number, default: 1 },
  status: {
    type: String,
    enum: ['IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED'],
    default: 'IN_PROGRESS',
    required: true,
  },
  lastHeartbeat: { type: Date, default: Date.now },
  lastSavedAt: { type: Date, default: Date.now },
});

attemptSchema.index({ examinationId: 1, studentId: 1, attemptNumber: 1 }, { unique: true });
attemptSchema.index(
  { examinationId: 1, studentId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'IN_PROGRESS' } }
);
attemptSchema.index({ status: 1, expiresAt: 1 });

export const Attempt = mongoose.model<IAttempt>('Attempt', attemptSchema);
