import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type QuestionEvalStatus = 'CORRECT' | 'WRONG' | 'UNANSWERED' | 'DELETED';

export interface IQuestionEvaluation {
  questionId: Types.ObjectId;
  questionNumber: number;
  subject: 'Mathematics' | 'Physics' | 'Chemistry';
  questionType: 'MCQ' | 'NUMERICAL';
  selectedAnswer: string | null;
  correctAnswer: string;
  marksAwarded: number;
  status: QuestionEvalStatus;
}

export interface IResult extends Document {
  examinationId: Types.ObjectId;
  attemptId: Types.ObjectId;
  studentId: Types.ObjectId;
  mathematicsScore: number;
  physicsScore: number;
  chemistryScore: number;
  totalScore: number;
  maximumMarks: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  deletedCount: number;
  accuracy: number;
  scorePercentage: number;
  timeTakenSeconds: number;
  questionEvaluations: IQuestionEvaluation[];
  submittedAt: Date;
  syncStatus?: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED' | 'CONFLICT';
  syncedAt?: Date;
}

const questionEvalSchema = new Schema<IQuestionEvaluation>(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    questionNumber: { type: Number, required: true },
    subject: { type: String, enum: ['Mathematics', 'Physics', 'Chemistry'], required: true },
    questionType: { type: String, enum: ['MCQ', 'NUMERICAL'], required: true },
    selectedAnswer: { type: String, default: null },
    correctAnswer: { type: String, required: true },
    marksAwarded: { type: Number, required: true },
    status: {
      type: String,
      enum: ['CORRECT', 'WRONG', 'UNANSWERED', 'DELETED'],
      required: true,
    },
  },
  { _id: false }
);

const resultSchema = new Schema<IResult>({
  examinationId: { type: Schema.Types.ObjectId, ref: 'Examination', required: true },
  attemptId: { type: Schema.Types.ObjectId, ref: 'Attempt', required: true, unique: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  mathematicsScore: { type: Number, required: true },
  physicsScore: { type: Number, required: true },
  chemistryScore: { type: Number, required: true },
  totalScore: { type: Number, required: true },
  maximumMarks: { type: Number, required: true },
  correctCount: { type: Number, required: true },
  wrongCount: { type: Number, required: true },
  unansweredCount: { type: Number, required: true },
  deletedCount: { type: Number, required: true },
  accuracy: { type: Number, required: true },
  scorePercentage: { type: Number, required: true },
  timeTakenSeconds: { type: Number, required: true },
  questionEvaluations: { type: [questionEvalSchema], required: true },
  submittedAt: { type: Date, required: true },
  syncStatus: {
    type: String,
    enum: ['PENDING', 'SYNCING', 'SYNCED', 'FAILED', 'CONFLICT'],
    default: 'PENDING',
  },
  syncedAt: { type: Date },
});

resultSchema.index({ examinationId: 1, totalScore: -1 });
resultSchema.index({ studentId: 1, submittedAt: -1 });

export const Result = mongoose.model<IResult>('Result', resultSchema);
