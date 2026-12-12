import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    accountMode: {
      type: String,
      enum: ['both', 'lender', 'borrower'],
      default: 'both',
    },
    location: {
      type: String,
      required: [true, 'Location / neighborhood is required'],
      trim: true,
      maxlength: 80,
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: 400,
    },
    avatarColor: {
      type: String,
      default: '#1F4E3D',
    },
    isSuspended: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
