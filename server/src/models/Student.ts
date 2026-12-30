import mongoose, { Schema, type Document } from 'mongoose';

export interface IStudent extends Document {
  fullName: string;
  rollNumber: string;
  phoneNumber?: string;
  email?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const studentSchema = new Schema<IStudent>(
  {
    fullName: { type: String, required: true, trim: true },
    rollNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    phoneNumber: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Student = mongoose.model<IStudent>('Student', studentSchema);
