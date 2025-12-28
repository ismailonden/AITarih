
export type UserRole = 'admin' | 'user';

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  date: string;
}

export interface User {
  id: string;
  name: string;
  email?: string; // Optional for existing mock users, required for new signups
  isVerified?: boolean;
  avatar: string;
  bio: string;
  views: number;
  joinedDate: string;
  role: UserRole;
  status?: 'pending' | 'approved' | 'rejected';
  favorites: string[]; // IDs of favorited photos
  dailyViewCount?: number;
  lastViewDate?: string; // ISO date string YYYY-MM-DD
  stats?: {
    totalProfileViews: number;
    totalSiteVisits?: number;
  };
}

export interface HistoryPhoto {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  lat: number;
  lng: number;
  location?: string; // Location name (e.g., "Istanbul, Turkey")
  uploaderId: string;
  date: string; // upload date
  year: number; // historical year
  tags: string[];
  article?: string;
  views: number;
  status?: 'pending' | 'approved' | 'rejected';
  comments: Comment[];
}

export enum Language {
  TR = 'TR',
  EN = 'EN'
}

export interface AppState {
  currentUser: User | null;
  photos: HistoryPhoto[];
  members: User[];
  language: Language;
}
