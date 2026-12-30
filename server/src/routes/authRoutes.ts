import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Student } from '../models/Student.js';
import { ExamAssignment } from '../models/ExamAssignment.js';
import { Examination } from '../models/Examination.js';
import {
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many login attempts. Try again later.' } },
});

const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

authRouter.post('/admin/login', loginLimiter, async (req, res, next) => {
  try {
    const { email, password } = adminLoginSchema.parse(req.body);
    const user = await User.findOne({ email: email.toLowerCase().trim(), role: 'ADMIN' });
    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAuthToken({
      sub: user._id.toString(),
      role: 'ADMIN',
      fullName: user.fullName,
      email: user.email,
    });
    setAuthCookie(res, token);

    res.json({
      user: {
        id: user._id.toString(),
        role: 'ADMIN',
        fullName: user.fullName,
        email: user.email,
      },
    });
  } catch (err) {
    next(err);
  }
});

const studentAccessSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  rollNumber: z.string().min(2, 'Roll number is required'),
  phoneNumber: z.string().min(10, 'Valid phone number is required').max(15),
  accessCode: z.string().min(3, 'Access code is required'),
});

authRouter.post('/student/access', loginLimiter, async (req, res, next) => {
  try {
    const { fullName, rollNumber, phoneNumber, accessCode } = studentAccessSchema.parse(req.body);
    const normalizedRoll = rollNumber.trim().toUpperCase();

    let student = await Student.findOne({ rollNumber: normalizedRoll });
    if (!student) {
      student = await Student.create({
        fullName: fullName.trim(),
        rollNumber: normalizedRoll,
        phoneNumber: phoneNumber.trim(),
        isActive: true,
      });
    } else {
      if (!student.isActive) {
        throw new AppError('Student record is inactive', 401, 'STUDENT_INACTIVE');
      }
      if (student.fullName.trim().toLowerCase() !== fullName.trim().toLowerCase()) {
        throw new AppError(
          'Full name does not match the registered roll number',
          401,
          'NAME_MISMATCH'
        );
      }
    }

    let assignments = await ExamAssignment.find({ studentId: student._id });
    if (assignments.length === 0) {
      const activeExam = await Examination.findOne({ status: 'Active' }).sort({ createdAt: -1 });
      if (!activeExam) {
        throw new AppError('No active examination available', 403, 'NO_ACTIVE_EXAM');
      }
      const accessCodeHash = await bcrypt.hash(accessCode.trim(), 10);
      const created = await ExamAssignment.create({
        examinationId: activeExam._id,
        studentId: student._id,
        accessCodeHash,
        allowedAttempts: 1,
        assignedAt: new Date(),
      });
      assignments = [created];
    }

    let matchedExamId: string | null = null;
    for (const assignment of assignments) {
      const ok = await bcrypt.compare(accessCode.trim(), assignment.accessCodeHash);
      if (ok) {
        const exam = await Examination.findById(assignment.examinationId);
        if (exam && (exam.status === 'Active' || exam.status === 'Closed')) {
          matchedExamId = exam._id.toString();
          break;
        }
      }
    }

    if (!matchedExamId) {
      throw new AppError('Invalid examination access code', 401, 'INVALID_ACCESS_CODE');
    }

    if (phoneNumber && student.phoneNumber !== phoneNumber.trim()) {
      student.phoneNumber = phoneNumber.trim();
      await student.save();
    }

    const token = signAuthToken({
      sub: student._id.toString(),
      role: 'STUDENT',
      fullName: student.fullName,
      rollNumber: student.rollNumber,
    });
    setAuthCookie(res, token);

    res.json({
      user: {
        id: student._id.toString(),
        role: 'STUDENT',
        fullName: student.fullName,
        rollNumber: student.rollNumber,
      },
      examinationId: matchedExamId,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.auth });
});
