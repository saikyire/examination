import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IExamImportJob extends Document {
  examinationId: Types.ObjectId;
  questionPaperFileId?: Types.ObjectId;
  answerKeyFileId?: Types.ObjectId;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  progress: number;
  extractedQuestionCount: number;
  extractedAnswerCount: number;
  matchedQuestionCount: number;
  validationErrors: string[];
  errorMessage?: string;
  startedAt: Date;
  completedAt?: Date;
}

const examImportJobSchema = new Schema<IExamImportJob>({
  examinationId: { type: Schema.Types.ObjectId, ref: 'Examination', required: true },
  questionPaperFileId: { type: Schema.Types.ObjectId, ref: 'FileAsset' },
  answerKeyFileId: { type: Schema.Types.ObjectId, ref: 'FileAsset' },
  status: {
    type: String,
    enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
    default: 'PENDING',
  },
  progress: { type: Number, default: 0 },
  extractedQuestionCount: { type: Number, default: 0 },
  extractedAnswerCount: { type: Number, default: 0 },
  matchedQuestionCount: { type: Number, default: 0 },
  validationErrors: { type: [String], default: [] },
  errorMessage: { type: String },
  startedAt: { type: Date, default: Date.now },
  completedAt: { type: Date },
});

export const ExamImportJob = mongoose.model<IExamImportJob>('ExamImportJob', examImportJobSchema);
