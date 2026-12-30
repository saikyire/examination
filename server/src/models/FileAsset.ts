import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IFileAsset extends Document {
  originalFileName: string;
  storageKey: string;
  fileType: 'QUESTION_PAPER_PDF' | 'ANSWER_KEY_PDF' | 'QUESTION_IMAGE';
  fileSize: number;
  checksum: string;
  uploadedBy?: Types.ObjectId;
  createdAt: Date;
}

const fileAssetSchema = new Schema<IFileAsset>(
  {
    originalFileName: { type: String, required: true },
    storageKey: { type: String, required: true, unique: true },
    fileType: {
      type: String,
      enum: ['QUESTION_PAPER_PDF', 'ANSWER_KEY_PDF', 'QUESTION_IMAGE'],
      required: true,
    },
    fileSize: { type: Number, required: true },
    checksum: { type: String, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const FileAsset = mongoose.model<IFileAsset>('FileAsset', fileAssetSchema);
