import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type SubjectName = 'Mathematics' | 'Physics' | 'Chemistry';
export type QuestionType = 'MCQ' | 'NUMERICAL';

export interface IQuestion extends Document {
  examinationId: Types.ObjectId;
  examinationVersion: number;
  questionNumber: number;
  subject: SubjectName;
  questionType: QuestionType;
  imageUrl: string;
  options: string[];
  correctAnswer: string;
  positiveMarks: number;
  negativeMarks: number;
  isDeleted: boolean;
  sourcePageNumber?: number;
  questionImageStorageKey?: string;
  extractionMethod?: 'TEXT' | 'OCR' | 'MANUAL' | 'HTML_IMPORT';
  extractedText?: string;
  validationStatus?: 'VERIFIED' | 'NEEDS_REVIEW' | 'MISSING_ANSWER' | 'DUPLICATE' | 'INVALID';
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
}

const questionSchema = new Schema<IQuestion>({
  examinationId: { type: Schema.Types.ObjectId, ref: 'Examination', required: true },
  examinationVersion: { type: Number, required: true, default: 1 },
  questionNumber: { type: Number, required: true },
  subject: { type: String, enum: ['Mathematics', 'Physics', 'Chemistry'], required: true },
  questionType: { type: String, enum: ['MCQ', 'NUMERICAL'], required: true },
  imageUrl: { type: String, required: true },
  options: { type: [String], default: ['A', 'B', 'C', 'D'] },
  correctAnswer: { type: String, required: true },
  positiveMarks: { type: Number, required: true, default: 4 },
  negativeMarks: { type: Number, required: true, default: -1 },
  isDeleted: { type: Boolean, default: false },
  sourcePageNumber: { type: Number },
  questionImageStorageKey: { type: String },
  extractionMethod: {
    type: String,
    enum: ['TEXT', 'OCR', 'MANUAL', 'HTML_IMPORT'],
    default: 'TEXT',
  },
  extractedText: { type: String },
  validationStatus: {
    type: String,
    enum: ['VERIFIED', 'NEEDS_REVIEW', 'MISSING_ANSWER', 'DUPLICATE', 'INVALID'],
    default: 'VERIFIED',
  },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: { type: Date },
});

questionSchema.index(
  { examinationId: 1, examinationVersion: 1, questionNumber: 1 },
  { unique: true }
);

export const Question = mongoose.model<IQuestion>('Question', questionSchema);
