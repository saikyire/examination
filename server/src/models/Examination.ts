import mongoose, { Schema, type Document } from 'mongoose';

export type ExamStatus = 'Draft' | 'Scheduled' | 'Active' | 'Closed' | 'Archived';

export interface IExamination extends Document {
  title: string;
  description?: string;
  durationMinutes: number;
  totalQuestions: number;
  maximumMarks: number;
  markingScheme: {
    correct: number;
    wrong: number;
    unanswered: number;
  };
  startDate?: Date;
  endDate?: Date;
  status: ExamStatus;
  resultRelease: boolean;
  answerReviewRelease: boolean;
  version: number;
  publicExamId?: string;
  examinationCode?: string;
  questionPaperFileId?: mongoose.Types.ObjectId;
  answerKeyFileId?: mongoose.Types.ObjectId;
  importJobId?: mongoose.Types.ObjectId;
  extractionStatus?: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  validationStatus?: 'PENDING' | 'VERIFIED' | 'NEEDS_REVIEW' | 'INVALID';
  publishedAt?: Date;
  linkActive?: boolean;
  linkExpiresAt?: Date;
  totalMCQQuestions?: number;
  totalNumericalQuestions?: number;
  totalDeletedQuestions?: number;
  deliveryMode?: 'ONLINE_CLOUD' | 'OFFLINE_LAN';
  createdAt: Date;
  updatedAt: Date;
}

const examinationSchema = new Schema<IExamination>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    durationMinutes: { type: Number, required: true, min: 1 },
    totalQuestions: { type: Number, required: true, min: 1 },
    maximumMarks: { type: Number, required: true, min: 1 },
    markingScheme: {
      correct: { type: Number, required: true, default: 4 },
      wrong: { type: Number, required: true, default: -1 },
      unanswered: { type: Number, required: true, default: 0 },
    },
    startDate: { type: Date },
    endDate: { type: Date },
    status: {
      type: String,
      enum: ['Draft', 'Scheduled', 'Active', 'Closed', 'Archived'],
      default: 'Draft',
      required: true,
    },
    resultRelease: { type: Boolean, default: true },
    answerReviewRelease: { type: Boolean, default: false },
    version: { type: Number, required: true, default: 1 },
    publicExamId: { type: String, unique: true, sparse: true, trim: true },
    examinationCode: { type: String, trim: true },
    questionPaperFileId: { type: Schema.Types.ObjectId, ref: 'FileAsset' },
    answerKeyFileId: { type: Schema.Types.ObjectId, ref: 'FileAsset' },
    importJobId: { type: Schema.Types.ObjectId, ref: 'ExamImportJob' },
    extractionStatus: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
    },
    validationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'NEEDS_REVIEW', 'INVALID'],
      default: 'PENDING',
    },
    publishedAt: { type: Date },
    linkActive: { type: Boolean, default: true },
    linkExpiresAt: { type: Date },
    totalMCQQuestions: { type: Number, default: 0 },
    totalNumericalQuestions: { type: Number, default: 0 },
    totalDeletedQuestions: { type: Number, default: 0 },
    deliveryMode: {
      type: String,
      enum: ['ONLINE_CLOUD', 'OFFLINE_LAN'],
      default: 'OFFLINE_LAN',
    },
  },
  { timestamps: true }
);

examinationSchema.index({ status: 1, startDate: 1, endDate: 1 });

export const Examination = mongoose.model<IExamination>('Examination', examinationSchema);
