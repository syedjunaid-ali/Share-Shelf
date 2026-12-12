export type ItemType = 'book' | 'household';
export type ItemCondition = 'Like New' | 'Good' | 'Well-Loved';
export type ItemStatus = 'available' | 'borrowed' | 'paused';
export type AccountMode = 'both' | 'lender' | 'borrower';
export type UserRole = 'user' | 'admin';
export type RequestStatus = 'pending' | 'accepted' | 'borrowed' | 'returned' | 'rejected' | 'cancelled';

export interface UserStats {
  sharedCount: number;
  lentCompleted: number;
  borrowedCompleted: number;
  avgRating: number | null;
  reviewCount: number;
}

export interface User {
  id: string;
  name: string;
  email?: string;
  role: UserRole;
  accountMode: AccountMode;
  location: string;
  bio: string;
  avatarColor: string;
  isSuspended?: boolean;
  createdAt?: string;
  stats?: UserStats;
}

export interface Item {
  id: string;
  _id?: string;
  owner: {
    _id?: string;
    id?: string;
    name: string;
    location: string;
    bio?: string;
    avatarColor: string;
    accountMode?: AccountMode;
  };
  title: string;
  itemType: ItemType;
  category: string;
  authorOrBrand: string;
  condition: ItemCondition;
  description: string;
  location: string;
  pickupNotes: string;
  maxLoanDays: number;
  imageUrl: string;
  status: ItemStatus;
  completedBorrows?: number;
  rating?: {
    avg: number | null;
    count: number;
  };
  activeBorrow?: {
    status: RequestStatus;
    dueDate: string | null;
  } | null;
  createdAt: string;
}

export interface RequestMessage {
  _id?: string;
  sender: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export interface BorrowRequest {
  id: string;
  item: {
    id: string;
    title: string;
    itemType: ItemType;
    category: string;
    imageUrl: string;
    location: string;
    pickupNotes: string;
    status: ItemStatus;
  } | null;
  borrower: {
    id: string;
    name: string;
    location: string;
    avatarColor: string;
  } | null;
  lender: {
    id: string;
    name: string;
    location: string;
    avatarColor: string;
  } | null;
  requestedDays: number;
  message: string;
  lenderNote: string;
  status: RequestStatus;
  dueDate: string | null;
  borrowedAt: string | null;
  returnedAt: string | null;
  messages: RequestMessage[];
  review: {
    rating: number;
    comment: string;
    createdAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityStats {
  totalItems: number;
  availableItems: number;
  booksCount: number;
  householdCount: number;
  completedLoans: number;
  activeLoans: number;
  locations: string[];
}

export const BOOK_CATEGORIES = [
  'Fiction',
  'Sci-Fi & Fantasy',
  'Design & Tech',
  'Cooking & Food',
  'Nature & Gardening',
  'History & Biography',
  'Self-Help & Ideas',
  'Children & YA',
];

export const HOUSEHOLD_CATEGORIES = [
  'Tools & DIY',
  'Kitchen & Baking',
  'Camping & Outdoors',
  'Board Games',
  'Home & Cleaning',
  'Garden & Yard',
  'Electronics & Gear',
  'Party & Hosting',
];
