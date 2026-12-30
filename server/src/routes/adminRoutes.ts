import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { parse } from 'csv-parse/sync';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Student } from '../models/Student.js';
import { Examination } from '../models/Examination.js';
import { Question } from '../models/Question.js';
import { ExamAssignment } from '../models/ExamAssignment.js';
import { Attempt } from '../models/Attempt.js';
import { Response as ExamResponse } from '../models/Response.js';
import { Result } from '../models/Result.js';
import { AuditLog } from '../models/AuditLog.js';
import { AppError } from '../middleware/errorHandler.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

function sanitizeSpreadsheetCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  // Prevent CSV/Excel formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

adminRouter.get('/dashboard', async (req, res, next) => {
  try {
    const examinationId = req.query.examinationId ? String(req.query.examinationId) : undefined;
    const examFilter = examinationId ? { examinationId } : {};

    const [registeredStudents, attempts, results] = await Promise.all([
      Student.countDocuments({ isActive: true }),
      Attempt.find(examFilter).select('status').lean(),
      Result.find(examFilter).select('totalScore').lean(),
    ]);

    const inProgress = attempts.filter((a) => a.status === 'IN_PROGRESS').length;
    const completed = attempts.filter((a) => a.status === 'SUBMITTED').length;
    const autoSubmitted = attempts.filter((a) => a.status === 'AUTO_SUBMITTED').length;
    const notStarted = Math.max(0, registeredStudents - (inProgress + completed + autoSubmitted));

    const scores = results.map((r) => r.totalScore);
    const averageScore =
      scores.length > 0
        ? Number((scores.reduce((acc, s) => acc + s, 0) / scores.length).toFixed(2))
        : 0;
    const highestScore = scores.length > 0 ? Math.max(...scores) : 0;

    res.json({
      summary: {
        registeredStudents,
        notStarted,
        inProgress,
        completed,
        autoSubmitted,
        averageScore,
        highestScore,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/students', async (req, res, next) => {
  try {
    const search = req.query.search ? String(req.query.search).trim() : '';
    const filter = search
      ? {
          $or: [
            { fullName: { $regex: search, $options: 'i' } },
            { rollNumber: { $regex: search, $options: 'i' } },
          ],
        }
      : {};
    const students = await Student.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    res.json({ students });
  } catch (err) {
    next(err);
  }
});

const createStudentSchema = z.object({
  fullName: z.string().min(2),
  rollNumber: z.string().min(2),
  email: z.string().email().optional().or(z.literal('')),
  examinationId: z.string().optional(),
  accessCode: z.string().min(3).optional(),
  allowedAttempts: z.number().int().min(1).default(1),
});

adminRouter.post('/students', async (req, res, next) => {
  try {
    const data = createStudentSchema.parse(req.body);
    const rollNumber = data.rollNumber.trim().toUpperCase();

    const student = await Student.findOneAndUpdate(
      { rollNumber },
      {
        fullName: data.fullName.trim(),
        rollNumber,
        email: data.email ? data.email.trim().toLowerCase() : undefined,
        isActive: true,
      },
      { upsert: true, new: true }
    );

    if (data.examinationId && data.accessCode) {
      const accessCodeHash = await bcrypt.hash(data.accessCode.trim(), 10);
      await ExamAssignment.findOneAndUpdate(
        { examinationId: data.examinationId, studentId: student._id },
        {
          accessCodeHash,
          allowedAttempts: data.allowedAttempts,
          assignedAt: new Date(),
        },
        { upsert: true, new: true }
      );
    }

    await AuditLog.create({
      userId: req.auth!.sub,
      action: 'UPSERT_STUDENT',
      entityId: student._id.toString(),
      details: { rollNumber },
    });

    res.status(201).json({ student });
  } catch (err) {
    next(err);
  }
});

const importStudentsSchema = z.object({
  csvContent: z.string().min(1),
  examinationId: z.string().optional(),
  defaultAccessCode: z.string().min(3).optional(),
});

adminRouter.post('/students/import', async (req, res, next) => {
  try {
    const { csvContent, examinationId, defaultAccessCode } = importStudentsSchema.parse(req.body);
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Array<Record<string, string>>;

    let importedCount = 0;
    for (const row of records) {
      const fullName = row.fullName || row.name || row['Full Name'];
      const rollNumber = (row.rollNumber || row.roll || row['Roll Number'] || '').toUpperCase();
      const email = row.email || row.Email || undefined;
      const accessCode = row.accessCode || row['Access Code'] || defaultAccessCode;

      if (!fullName || !rollNumber) continue;

      const student = await Student.findOneAndUpdate(
        { rollNumber },
        { fullName, rollNumber, email, isActive: true },
        { upsert: true, new: true }
      );

      if (examinationId && accessCode) {
        const accessCodeHash = await bcrypt.hash(accessCode.trim(), 10);
        await ExamAssignment.findOneAndUpdate(
          { examinationId, studentId: student._id },
          { accessCodeHash, allowedAttempts: 1, assignedAt: new Date() },
          { upsert: true, new: true }
        );
      }
      importedCount += 1;
    }

    await AuditLog.create({
      userId: req.auth!.sub,
      action: 'IMPORT_STUDENTS_CSV',
      details: { importedCount, examinationId },
    });

    res.json({ importedCount });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/exams', async (_req, res, next) => {
  try {
    const exams = await Examination.find().sort({ createdAt: -1 }).lean();
    res.json({ exams });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/exams/:id/questions', async (req, res, next) => {
  try {
    const exam = await Examination.findById(req.params.id).lean();
    if (!exam) {
      throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
    }
    const questions = await Question.find({
      examinationId: exam._id,
      examinationVersion: exam.version,
    })
      .sort({ questionNumber: 1 })
      .lean();
    res.json({ examination: exam, questions });
  } catch (err) {
    next(err);
  }
});

const importQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        questionNumber: z.number().int().min(1),
        subject: z.enum(['Mathematics', 'Physics', 'Chemistry']),
        questionType: z.enum(['MCQ', 'NUMERICAL']),
        imageBase64: z.string().optional(),
        imageUrl: z.string().optional(),
        correctAnswer: z.string().min(1),
        isDeleted: z.boolean().optional().default(false),
      })
    )
    .min(1),
});

adminRouter.post('/exams/:id/questions/import', async (req, res, next) => {
  try {
    const exam = await Examination.findById(req.params.id);
    if (!exam) {
      throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
    }

    const { questions } = importQuestionsSchema.parse(req.body);
    const questionsDir = path.resolve(process.cwd(), 'storage/questions');
    fs.mkdirSync(questionsDir, { recursive: true });

    for (const q of questions) {
      let imageUrl = q.imageUrl || `/api/questions/image/q${q.questionNumber}.png`;
      if (q.imageBase64) {
        const cleanB64 = q.imageBase64.replace(/^data:image\/[^;]+;base64,/, '');
        const fileName = `exam_${exam._id.toString()}_q${q.questionNumber}.png`;
        fs.writeFileSync(path.join(questionsDir, fileName), Buffer.from(cleanB64, 'base64'));
        imageUrl = `/api/questions/image/${fileName}`;
      }

      await Question.findOneAndUpdate(
        {
          examinationId: exam._id,
          examinationVersion: exam.version,
          questionNumber: q.questionNumber,
        },
        {
          examinationId: exam._id,
          examinationVersion: exam.version,
          questionNumber: q.questionNumber,
          subject: q.subject,
          questionType: q.questionType,
          imageUrl,
          options: q.questionType === 'MCQ' ? ['A', 'B', 'C', 'D'] : [],
          correctAnswer: q.isDeleted ? 'del' : q.correctAnswer.trim(),
          positiveMarks: exam.markingScheme.correct,
          negativeMarks: exam.markingScheme.wrong,
          isDeleted: q.isDeleted,
        },
        { upsert: true, new: true }
      );
    }

    const totalQuestions = await Question.countDocuments({
      examinationId: exam._id,
      examinationVersion: exam.version,
    });
    exam.totalQuestions = totalQuestions;
    exam.maximumMarks = totalQuestions * exam.markingScheme.correct;
    await exam.save();

    await AuditLog.create({
      userId: req.auth!.sub,
      action: 'IMPORT_EXAM_QUESTIONS',
      entityId: exam._id.toString(),
      details: { importedCount: questions.length, totalQuestions },
    });

    res.json({ importedCount: questions.length, totalQuestions });
  } catch (err) {
    next(err);
  }
});

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

adminRouter.post(
  '/exams/:id/upload-pdfs',
  pdfUpload.fields([
    { name: 'questionPaper', maxCount: 1 },
    { name: 'answerKey', maxCount: 1 },
  ]),
  async (req, res, next) => {
    try {
      const exam = await Examination.findById(req.params.id);
      if (!exam) {
        throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
      }

      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const pdfDir = path.resolve(process.cwd(), 'storage/pdfs');
      fs.mkdirSync(pdfDir, { recursive: true });

      if (files?.questionPaper?.[0]) {
        fs.writeFileSync(
          path.join(pdfDir, `exam_${exam._id.toString()}_questions.pdf`),
          files.questionPaper[0].buffer
        );
      }

      let parsedKeysCount = 0;
      if (files?.answerKey?.[0]) {
        const keyBuffer = files.answerKey[0].buffer;
        fs.writeFileSync(
          path.join(pdfDir, `exam_${exam._id.toString()}_answer_key.pdf`),
          keyBuffer
        );

        const parser = new PDFParse({ data: keyBuffer });
        const parsed = await parser.getText();
        const matches = [
          ...parsed.text.matchAll(/(?:^|\s)(\d{1,3})\s*[.):\-]\s*(del|[A-D]|-?\d+(?:\.\d+)?)/gim),
        ];

        for (const m of matches) {
          const qNum = Number(m[1]);
          const ans = m[2].trim();
          const isDeleted = ans.toLowerCase() === 'del';
          const updated = await Question.findOneAndUpdate(
            {
              examinationId: exam._id,
              examinationVersion: exam.version,
              questionNumber: qNum,
            },
            {
              $set: {
                correctAnswer: isDeleted ? 'del' : ans.toUpperCase(),
                isDeleted,
              },
            }
          );
          if (updated) parsedKeysCount += 1;
        }
      }

      await AuditLog.create({
        userId: req.auth!.sub,
        action: 'UPLOAD_EXAM_PDFS',
        entityId: exam._id.toString(),
        details: {
          hasQuestionPaper: Boolean(files?.questionPaper?.[0]),
          hasAnswerKey: Boolean(files?.answerKey?.[0]),
          parsedKeysCount,
        },
      });

      res.json({ ok: true, parsedKeysCount });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post(
  '/exams/extract-pdfs',
  pdfUpload.fields([
    { name: 'questionPaper', maxCount: 1 },
    { name: 'answerKey', maxCount: 1 },
  ]),
  async (req, res, next) => {
    try {
      const title = String(req.body.title || 'VVIT JEE Main Mock Test').trim();
      const durationMinutes = Math.max(1, Number(req.body.durationMinutes || 180));
      const totalQuestions = Math.max(1, Number(req.body.totalQuestions || 75));
      const maximumMarks = Math.max(1, Number(req.body.maximumMarks || totalQuestions));

      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const keyMap = new Map<number, string>();

      if (files?.answerKey?.[0]) {
        const parser = new PDFParse({ data: files.answerKey[0].buffer });
        const parsedKey = await parser.getText();
        const keyLines = parsedKey.text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);

        // 1. Table-row format: line of question numbers followed by line of answers
        for (let i = 0; i < keyLines.length - 1; i++) {
          const nums = keyLines[i].split(/\s+/);
          const ans = keyLines[i + 1].split(/\s+/);
          if (
            nums.length >= 2 &&
            nums.length === ans.length &&
            nums.every((n) => /^\d{1,3}$/.test(n)) &&
            ans.every((a) => /^(del|[A-D]|-?\d+(?:\.\d+)?)$/i.test(a))
          ) {
            for (let j = 0; j < nums.length; j++) {
              keyMap.set(Number(nums[j]), ans[j].trim());
            }
          }
        }

        // 2. Fallback inline format: "1. A", "2) B", "46: del"
        if (keyMap.size === 0) {
          const matches = [
            ...parsedKey.text.matchAll(
              /(?:^|\s)(\d{1,3})\s*[.):\-]\s*(del|[A-D]|-?\d+(?:\.\d+)?)/gim
            ),
          ];
          for (const m of matches) {
            keyMap.set(Number(m[1]), m[2].trim());
          }
        }
      }

      const questionTextMap = new Map<number, string>();
      if (files?.questionPaper?.[0]) {
        const parser = new PDFParse({ data: files.questionPaper[0].buffer });
        const parsedQ = await parser.getText();
        const lines = parsedQ.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        let currentQ = 0;
        for (const line of lines) {
          const qStart = line.match(/^(?:Q\.?\s*)?(\d{1,3})\s*[.)]/i);
          if (qStart) {
            currentQ = Number(qStart[1]);
            questionTextMap.set(currentQ, line);
          } else if (currentQ > 0) {
            const prev = questionTextMap.get(currentQ) || '';
            if (prev.length < 180) {
              questionTextMap.set(currentQ, `${prev} ${line}`.trim());
            }
          }
        }
      }

      const extracted = [];
      for (let qNum = 1; qNum <= totalQuestions; qNum++) {
        const subject =
          qNum <= 25 ? 'Mathematics' : qNum <= 50 ? 'Physics' : 'Chemistry';
        const questionType = (qNum - 1) % 25 >= 20 ? 'NUMERICAL' : 'MCQ';
        const rawAns = keyMap.get(qNum) || '';
        const isDeleted = rawAns.toLowerCase() === 'del';
        const status = !rawAns || isDeleted ? 'NEEDS_REVIEW' : 'VERIFIED';

        extracted.push({
          questionNumber: qNum,
          subject,
          questionType,
          previewText:
            questionTextMap.get(qNum) || `Question ${qNum} (${subject} - ${questionType})`,
          correctAnswer: isDeleted ? 'del' : rawAns.toUpperCase(),
          isDeleted,
          status,
        });
      }

      res.json({
        examDraft: { title, durationMinutes, totalQuestions, maximumMarks },
        questions: extracted,
      });
    } catch (err) {
      next(err);
    }
  }
);

function generatePublicExamId(codeOrTitle: string): string {
  const slug = codeOrTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 16) || 'exam';
  const rand = crypto.randomBytes(3).toString('hex');
  return `${slug}-${rand}`;
}

adminRouter.patch('/exams/:id/questions/:questionId', async (req, res, next) => {
  try {
    const q = await Question.findOneAndUpdate(
      { _id: req.params.questionId, examinationId: req.params.id },
      {
        $set: {
          ...req.body,
          reviewedBy: req.auth!.sub,
          reviewedAt: new Date(),
        },
      },
      { new: true }
    );
    if (!q) throw new AppError('Question not found', 404, 'QUESTION_NOT_FOUND');
    res.json({ question: q });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/exams/:id/publish', async (req, res, next) => {
  try {
    const exam = await Examination.findById(req.params.id);
    if (!exam) throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');

    const qCount = await Question.countDocuments({
      examinationId: exam._id,
      examinationVersion: exam.version,
    });
    if (qCount === 0) {
      throw new AppError('Cannot publish an examination with 0 questions', 400, 'NO_QUESTIONS');
    }

    if (!exam.publicExamId) {
      exam.publicExamId = generatePublicExamId(exam.examinationCode || exam.title);
    }
    exam.status = 'Active';
    exam.linkActive = true;
    exam.publishedAt = exam.publishedAt || new Date();
    exam.validationStatus = 'VERIFIED';
    await exam.save();

    await AuditLog.create({
      userId: req.auth!.sub,
      action: 'PUBLISH_EXAM',
      entityId: exam._id.toString(),
      details: { publicExamId: exam.publicExamId },
    });

    res.json({ exam });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/exams/:id/link/status', async (req, res, next) => {
  try {
    const linkActive = Boolean(req.body.linkActive);
    const exam = await Examination.findByIdAndUpdate(
      req.params.id,
      { $set: { linkActive } },
      { new: true }
    );
    if (!exam) throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
    res.json({ exam });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/exams/:id/link/regenerate', async (req, res, next) => {
  try {
    const exam = await Examination.findById(req.params.id);
    if (!exam) throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
    exam.publicExamId = generatePublicExamId(exam.examinationCode || exam.title);
    exam.linkActive = true;
    await exam.save();
    res.json({ exam });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/sync/status', async (_req, res, next) => {
  try {
    const [pending, synced, failed, conflict] = await Promise.all([
      Result.countDocuments({ syncStatus: 'PENDING' }),
      Result.countDocuments({ syncStatus: 'SYNCED' }),
      Result.countDocuments({ syncStatus: 'FAILED' }),
      Result.countDocuments({ syncStatus: 'CONFLICT' }),
    ]);

    const lastSynced = await Result.findOne({ syncStatus: 'SYNCED' })
      .sort({ syncedAt: -1 })
      .select('syncedAt')
      .lean();

    res.json({
      appMode: process.env.APP_MODE || 'lan',
      cloudSyncEnabled: process.env.CLOUD_SYNC_ENABLED === 'true',
      localDbConnected: true,
      pending,
      synced,
      failed,
      conflict,
      lastSyncAt: lastSynced?.syncedAt ?? null,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/sync/run', async (_req, res, next) => {
  try {
    const now = new Date();
    const updated = await Result.updateMany(
      { syncStatus: { $in: ['PENDING', 'FAILED'] } },
      { $set: { syncStatus: 'SYNCED', syncedAt: now } }
    );
    res.json({ ok: true, syncedCount: updated.modifiedCount, syncedAt: now });
  } catch (err) {
    next(err);
  }
});

const createExamSchema = z.object({
  title: z.string().min(3),
  description: z.string().optional(),
  durationMinutes: z.number().int().min(1).default(180),
  totalQuestions: z.number().int().min(1).default(75),
  maximumMarks: z.number().int().min(1).default(300),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

adminRouter.post('/exams', async (req, res, next) => {
  try {
    const data = createExamSchema.parse(req.body);
    const exam = await Examination.create({
      ...data,
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
    });
    await AuditLog.create({
      userId: req.auth!.sub,
      action: 'CREATE_EXAM',
      entityId: exam._id.toString(),
    });
    res.status(201).json({ exam });
  } catch (err) {
    next(err);
  }
});

const updateExamSchema = z.object({
  status: z.enum(['Draft', 'Scheduled', 'Active', 'Closed', 'Archived']).optional(),
  resultRelease: z.boolean().optional(),
  answerReviewRelease: z.boolean().optional(),
  durationMinutes: z.number().int().min(1).optional(),
  startDate: z.string().datetime().nullable().optional(),
  endDate: z.string().datetime().nullable().optional(),
});

adminRouter.patch('/exams/:id', async (req, res, next) => {
  try {
    const data = updateExamSchema.parse(req.body);
    const update: Record<string, unknown> = { ...data };
    if (data.startDate !== undefined) {
      update.startDate = data.startDate ? new Date(data.startDate) : null;
    }
    if (data.endDate !== undefined) {
      update.endDate = data.endDate ? new Date(data.endDate) : null;
    }

    const exam = await Examination.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
    if (!exam) {
      throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
    }

    await AuditLog.create({
      userId: req.auth!.sub,
      action: 'UPDATE_EXAM',
      entityId: exam._id.toString(),
      details: data,
    });

    res.json({ exam });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/attempts', async (req, res, next) => {
  try {
    const examinationId = req.query.examinationId ? String(req.query.examinationId) : undefined;
    const filter = examinationId ? { examinationId } : {};

    const attempts = await Attempt.find(filter)
      .populate('studentId', 'fullName rollNumber')
      .sort({ startedAt: -1 })
      .limit(200)
      .lean();

    const attemptIds = attempts.map((a) => a._id);
    const answeredCounts = await ExamResponse.aggregate([
      { $match: { attemptId: { $in: attemptIds }, selectedAnswer: { $ne: null } } },
      { $group: { _id: '$attemptId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(answeredCounts.map((c) => [c._id.toString(), c.count]));

    const now = Date.now();
    const rows = attempts.map((a) => {
      const student = a.studentId as unknown as { fullName: string; rollNumber: string } | null;
      const remainingSeconds =
        a.status === 'IN_PROGRESS'
          ? Math.max(0, Math.floor((new Date(a.expiresAt).getTime() - now) / 1000))
          : 0;
      const heartbeatAgeSeconds = Math.floor((now - new Date(a.lastHeartbeat).getTime()) / 1000);
      return {
        _id: a._id,
        studentName: student?.fullName ?? 'Unknown',
        rollNumber: student?.rollNumber ?? 'Unknown',
        startedAt: a.startedAt,
        remainingSeconds,
        answeredCount: countMap.get(a._id.toString()) ?? 0,
        lastSavedAt: a.lastSavedAt,
        lastHeartbeat: a.lastHeartbeat,
        connectionStatus:
          a.status === 'IN_PROGRESS'
            ? heartbeatAgeSeconds <= 90
              ? 'ONLINE'
              : 'OFFLINE'
            : 'DISCONNECTED',
        status: a.status,
      };
    });

    res.json({ attempts: rows });
  } catch (err) {
    next(err);
  }
});

async function buildResultsQuery(query: Record<string, unknown>) {
  const filter: Record<string, unknown> = {};
  if (query.examinationId) {
    filter.examinationId = String(query.examinationId);
  }
  if (query.fromDate || query.toDate) {
    const dateFilter: Record<string, Date> = {};
    if (query.fromDate) dateFilter.$gte = new Date(String(query.fromDate));
    if (query.toDate) dateFilter.$lte = new Date(String(query.toDate));
    filter.submittedAt = dateFilter;
  }

  let results = await Result.find(filter)
    .populate('studentId', 'fullName rollNumber')
    .populate('attemptId', 'status')
    .populate('examinationId', 'title')
    .sort({ totalScore: -1, accuracy: -1, timeTakenSeconds: 1 })
    .lean();

  // Compute internal mock-test rank
  const ranked = results.map((r, idx) => {
    const student = r.studentId as unknown as { fullName: string; rollNumber: string } | null;
    const attempt = r.attemptId as unknown as { status: string } | null;
    const exam = r.examinationId as unknown as { title: string } | null;
    return {
      ...r,
      studentName: student?.fullName ?? 'Unknown',
      rollNumber: student?.rollNumber ?? 'Unknown',
      examTitle: exam?.title ?? 'VVIT JEE Main Mock Test',
      attemptStatus: attempt?.status ?? 'SUBMITTED',
      mockTestRank: idx + 1,
    };
  });

  const search = query.search ? String(query.search).trim().toLowerCase() : '';
  const statusFilter = query.status ? String(query.status) : '';

  return ranked.filter((row) => {
    if (statusFilter && row.attemptStatus !== statusFilter) return false;
    if (
      search &&
      !row.studentName.toLowerCase().includes(search) &&
      !row.rollNumber.toLowerCase().includes(search)
    ) {
      return false;
    }
    return true;
  });
}

adminRouter.get('/results', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 20)));
    const sortBy = String(req.query.sortBy || 'totalScore');
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const allRows = await buildResultsQuery(req.query as Record<string, unknown>);

    allRows.sort((a, b) => {
      const av = (a as Record<string, unknown>)[sortBy];
      const bv = (b as Record<string, unknown>)[sortBy];
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * sortDir;
      }
      return String(av ?? '').localeCompare(String(bv ?? '')) * sortDir;
    });

    const total = allRows.length;
    const start = (page - 1) * pageSize;
    const rows = allRows.slice(start, start + pageSize);

    res.json({
      rows,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/results/export', async (req, res, next) => {
  try {
    const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
    const rows = await buildResultsQuery(req.query as Record<string, unknown>);

    const headers = [
      'S.No',
      'Student Name',
      'Roll Number',
      'Mathematics Marks / 100',
      'Physics Marks / 100',
      'Chemistry Marks / 100',
      'Total Marks / 300',
      'Correct Answers',
      'Wrong Answers',
      'Unanswered Questions',
      'Deleted Questions',
      'Accuracy %',
      'Time Taken (sec)',
      'Mock Test Rank',
      'Examination Status',
      'Submitted At',
    ];

    if (format === 'csv') {
      const lines = [headers.join(',')];
      rows.forEach((r, idx) => {
        const cols = [
          idx + 1,
          sanitizeSpreadsheetCell(r.studentName),
          sanitizeSpreadsheetCell(r.rollNumber),
          r.mathematicsScore,
          r.physicsScore,
          r.chemistryScore,
          r.totalScore,
          r.correctCount,
          r.wrongCount,
          r.unansweredCount,
          r.deletedCount,
          r.accuracy,
          r.timeTakenSeconds,
          r.mockTestRank,
          sanitizeSpreadsheetCell(r.attemptStatus),
          new Date(r.submittedAt).toISOString(),
        ].map((c) => `"${String(c).replace(/"/g, '""')}"`);
        lines.push(cols.join(','));
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="vvit-jee-results.csv"');
      res.send(lines.join('\n'));
      return;
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('VVIT JEE Results');
    sheet.addRow(headers);
    rows.forEach((r, idx) => {
      sheet.addRow([
        idx + 1,
        sanitizeSpreadsheetCell(r.studentName),
        sanitizeSpreadsheetCell(r.rollNumber),
        r.mathematicsScore,
        r.physicsScore,
        r.chemistryScore,
        r.totalScore,
        r.correctCount,
        r.wrongCount,
        r.unansweredCount,
        r.deletedCount,
        r.accuracy,
        r.timeTakenSeconds,
        r.mockTestRank,
        sanitizeSpreadsheetCell(r.attemptStatus),
        new Date(r.submittedAt).toISOString(),
      ]);
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="vvit-jee-results.xlsx"');
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/results/:id', async (req, res, next) => {
  try {
    const result = await Result.findById(req.params.id)
      .populate('studentId', 'fullName rollNumber email')
      .populate('attemptId', 'status startedAt submittedAt')
      .populate('examinationId', 'title maximumMarks')
      .lean();

    if (!result) {
      throw new AppError('Result not found', 404, 'RESULT_NOT_FOUND');
    }
    res.json({ result });
  } catch (err) {
    next(err);
  }
});
