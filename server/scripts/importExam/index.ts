import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Examination } from '../../src/models/Examination.js';
import { Question, type SubjectName, type QuestionType } from '../../src/models/Question.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const HTML_PATH = path.resolve(process.cwd(), '../private-reference/VVIT_JEE_Main_mock_test.html');
const QUESTIONS_DIR = path.resolve(process.cwd(), 'storage/questions');
const ASSETS_DIR = path.resolve(process.cwd(), 'storage/assets');
const CLIENT_PUBLIC_DIR = path.resolve(process.cwd(), '../client/public');

function getSubject(qNum: number): SubjectName {
  if (qNum >= 1 && qNum <= 25) return 'Mathematics';
  if (qNum >= 26 && qNum <= 50) return 'Physics';
  return 'Chemistry';
}

function getQuestionType(qNum: number): QuestionType {
  return (qNum - 1) % 25 >= 20 ? 'NUMERICAL' : 'MCQ';
}

async function run(): Promise<void> {
  if (!fs.existsSync(HTML_PATH)) {
    throw new Error(`Source HTML not found at ${HTML_PATH}`);
  }

  const html = fs.readFileSync(HTML_PATH, 'utf8');

  // Extract VVIT logo
  const logoMatch = html.match(/<img[^>]*class="logo"[^>]*src="data:image\/png;base64,([^"]+)"/i);
  if (!logoMatch) {
    throw new Error('Could not extract VVIT University logo from HTML');
  }

  fs.mkdirSync(QUESTIONS_DIR, { recursive: true });
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  fs.mkdirSync(CLIENT_PUBLIC_DIR, { recursive: true });

  const logoBuffer = Buffer.from(logoMatch[1], 'base64');
  fs.writeFileSync(path.join(ASSETS_DIR, 'vvit-logo.png'), logoBuffer);
  fs.writeFileSync(path.join(CLIENT_PUBLIC_DIR, 'vvit-logo.png'), logoBuffer);

  // Extract answer key
  const keyMatch = html.match(/KEY\s*=\s*atob\("([^"]+)"\)\.split\(["'],["']\)/);
  if (!keyMatch) {
    throw new Error('Could not extract KEY array from HTML');
  }
  const keys = Buffer.from(keyMatch[1], 'base64').toString('utf8').split(',');
  if (keys.length !== 75) {
    throw new Error(`Expected 75 answer keys, found ${keys.length}`);
  }

  // Extract 75 Base64 PNG images
  const imgMatches = [...html.matchAll(/"data:image\/png;base64,([^"]+)"/g)];
  // Filter out the logo if it's in quotes, or take the 75 question images inside IMG array
  const imgArrayMatch = html.match(/const\s+IMG\s*=\s*\[([\s\S]*?)\];/);
  if (!imgArrayMatch) {
    throw new Error('Could not find IMG array in HTML');
  }
  const questionImgs = [...imgArrayMatch[1].matchAll(/"([^"]+)"/g)].map((m) =>
    m[1].replace(/^data:image\/[^;]+;base64,/, '')
  );

  if (questionImgs.length !== 75) {
    throw new Error(`Expected 75 question images, found ${questionImgs.length}`);
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required');
  }

  await mongoose.connect(mongoUri);

  let exam = await Examination.findOneAndUpdate(
    { title: 'VVIT JEE Main Mock Test', version: 1 },
    {
      $set: {
        description: 'Official VVIT University JEE Main Mock Examination (75 Questions, 180 Minutes)',
        durationMinutes: 180,
        totalQuestions: 75,
        maximumMarks: 75,
        markingScheme: { correct: 1, wrong: 0, unanswered: 0 },
        status: 'Active',
      },
    },
    { upsert: true, new: true }
  );

  for (let i = 0; i < 75; i++) {
    const qNum = i + 1;
    const fileName = `q${qNum}.png`;
    fs.writeFileSync(path.join(QUESTIONS_DIR, fileName), Buffer.from(questionImgs[i], 'base64'));

    const rawKey = keys[i].trim();
    const isDeleted = qNum === 46 || rawKey.toLowerCase() === 'del';
    const subject = getSubject(qNum);
    const questionType = getQuestionType(qNum);

    await Question.findOneAndUpdate(
      { examinationId: exam._id, examinationVersion: exam.version, questionNumber: qNum },
      {
        examinationId: exam._id,
        examinationVersion: exam.version,
        questionNumber: qNum,
        subject,
        questionType,
        imageUrl: `/api/questions/image/${fileName}`,
        options: questionType === 'MCQ' ? ['A', 'B', 'C', 'D'] : [],
        correctAnswer: isDeleted ? 'del' : rawKey,
        positiveMarks: 1,
        negativeMarks: 0,
        isDeleted,
      },
      { upsert: true, new: true }
    );
  }

  const count = await Question.countDocuments({
    examinationId: exam._id,
    examinationVersion: exam.version,
  });

  if (count !== 75) {
    throw new Error(`Validation failed: expected 75 questions in DB, got ${count}`);
  }

  console.log(`Successfully imported VVIT JEE Main Mock Test (${count} questions, Q46 deleted=${keys[45]}).`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
