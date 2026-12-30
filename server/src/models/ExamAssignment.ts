import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IExamAssignment extends Document {
  examinationId: Types.ObjectId;
  studentId: Types.ObjectId;
  accessCodeHash: string;
  allowedAttempts: number;
  assignedAt: Date;
}

const examAssignmentSchema = new Schema<IExamAssignment>({
  examinationId: { type: Schema.Types.ObjectId, ref: 'Examination', required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  accessCodeHash: { type: String, required: true },
  allowedAttempts: { type: Number, required: true, default: 1, min: 1 },
  assignedAt: { type: Date, default: Date.now },
});

examAssignmentSchema.index({ examinationId: 1, studentId: 1 }, { unique: true });

export const ExamAssignment = mongoose.model<IExamAssignment>(
  'ExamAssignment',
  examAssignmentSchema
);
