import mongoose from 'mongoose';

const caseSchema = new mongoose.Schema(
  {
    docId: {
      type: String,
      required: true,
      unique: true, 
      index: true,
    },
    url: {
      type: String,
      required: true,
    },
    title: {
      type: String,
    },
    court: {
      type: String,
    },
    decisionDate: {
      type: String, // can convert to Date later if needed
    },
  },
  {
    timestamps: true,
  }
);

export const Case = mongoose.model('Case', caseSchema);
