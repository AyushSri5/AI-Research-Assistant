import mongoose, { Schema } from 'mongoose';

export type PaperSource = 'arxiv' | 'semantic';

export interface PaperAttrs {
  id: string;
  title: string;
  abstract: string;
  source: PaperSource;
}

const paperSchema = new Schema<PaperAttrs>(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    abstract: { type: String, required: true },
    source: { type: String, required: true, enum: ['arxiv', 'semantic'] },
  },
  {
    timestamps: false,
    collection: 'papers',
  },
);

export const Paper =
  (mongoose.models.Paper as mongoose.Model<PaperAttrs>) ||
  mongoose.model<PaperAttrs>('Paper', paperSchema);
