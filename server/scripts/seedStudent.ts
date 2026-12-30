import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Student } from '../src/models/Student.js';
import { Examination } from '../src/models/Examination.js';
import { ExamAssignment } from '../src/models/ExamAssignment.js';

async function main() {
  await mongoose.connect(process.env.MONGODB_URI!);
  const s = await Student.findOneAndUpdate(
    { rollNumber: '24BQ1A0501' },
    { fullName: 'Ravi Kumar', rollNumber: '24BQ1A0501', isActive: true },
    { upsert: true, new: true }
  );
  const ex = await Examination.findOne({ title: 'VVIT JEE Main Mock Test' });
  if (!ex) throw new Error('Examination not found');
  const hash = await bcrypt.hash('VVIT2026', 10);
  await ExamAssignment.findOneAndUpdate(
    { examinationId: ex._id, studentId: s._id },
    { accessCodeHash: hash, allowedAttempts: 1, assignedAt: new Date() },
    { upsert: true, new: true }
  );
  console.log('Seeded Ravi Kumar (24BQ1A0501 / VVIT2026)');
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
