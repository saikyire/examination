import path from 'node:path';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../../src/models/User.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

async function run(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  const fullName = process.env.ADMIN_FULL_NAME || 'VVIT Exam Administrator';
  const email = (process.env.ADMIN_EMAIL || 'admin@vvit.edu.in').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!mongoUri || !password) {
    throw new Error('MONGODB_URI and ADMIN_PASSWORD must be set in environment');
  }

  await mongoose.connect(mongoUri);
  const passwordHash = await bcrypt.hash(password, 12);

  await User.findOneAndUpdate(
    { email },
    { fullName, email, passwordHash, role: 'ADMIN' },
    { upsert: true, new: true }
  );

  console.log(`Admin user provisioned: ${email}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed admin failed:', err);
  process.exit(1);
});
