import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: 120,
    },
    itemType: {
      type: String,
      enum: ['book', 'household'],
      required: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    authorOrBrand: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100,
    },
    condition: {
      type: String,
      enum: ['Like New', 'Good', 'Well-Loved'],
      default: 'Good',
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 1500,
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: 80,
    },
    pickupNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    maxLoanDays: {
      type: Number,
      default: 14,
      min: 1,
      max: 60,
    },
    imageUrl: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['available', 'borrowed', 'paused'],
      default: 'available',
      index: true,
    },
  },
  { timestamps: true }
);

itemSchema.index({ title: 'text', authorOrBrand: 'text', description: 'text', category: 'text', location: 'text' });

export const Item = mongoose.model('Item', itemSchema);
