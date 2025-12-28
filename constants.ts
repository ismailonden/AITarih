
import { User, HistoryPhoto } from './types';

export const MOCK_USERS: User[] = [
  {
    id: 'admin1',
    name: 'Sistem Yöneticisi',
    email: 'admin@historymap.com',
    isVerified: true,
    avatar: '/images/avatar-placeholder.png',
    bio: 'History Map baş editörü ve sistem yöneticisi.',
    views: 0,
    joinedDate: '2022-01-01',
    role: 'admin',
    favorites: [],
    dailyViewCount: 0,
    lastViewDate: new Date().toISOString().split('T')[0],
    stats: { totalProfileViews: 0, totalSiteVisits: 14500 }
  },
  {
    id: 'u1',
    name: 'Mimar Sinan Hayranı',
    email: 'mimar@historymap.com',
    isVerified: true,
    avatar: '/images/avatar-placeholder.png',
    bio: 'İstanbul aşığı ve tarih araştırmacısı.',
    views: 12500,
    joinedDate: '2023-01-15',
    role: 'user',
    favorites: [],
    dailyViewCount: 0,
    lastViewDate: new Date().toISOString().split('T')[0]
  },
  {
    id: 'u2',
    name: 'HistoryBuff_99',
    email: 'buff@historymap.com',
    isVerified: true,
    avatar: '/images/avatar-placeholder.png',
    bio: 'Collector of rare landscape photographs.',
    views: 8900,
    joinedDate: '2023-03-22',
    role: 'user',
    favorites: [],
    dailyViewCount: 0,
    lastViewDate: new Date().toISOString().split('T')[0]
  }
];

export const MOCK_PHOTOS: HistoryPhoto[] = [
  {
    id: 'p1',
    title: 'Galata Kulesi (1890)',
    description: '19. yüzyıl sonunda Galata Kulesi ve çevresi.',
    imageUrl: '/images/galata_1890.png',
    lat: 41.0256,
    lng: 28.9744,
    uploaderId: 'u1',
    date: '2024-05-10',
    year: 1890,
    tags: ['İstanbul', 'Kule', 'Osmanlı'],
    article: 'Galata Kulesi, İstanbul\'un en ikonik yapılarından biridir...',
    views: 1240,
    comments: [
      { id: 'c1', userId: 'u2', userName: 'HistoryBuff_99', text: 'Harika bir kare!', date: '2024-05-11' }
    ]
  },
  {
    id: 'p2',
    title: 'Anıtkabir İnşaatı (1944)',
    description: 'Atatürk\'ün ebedi istirahatgahının yükselişi.',
    imageUrl: '/images/anitkabir_1944.png',
    lat: 39.9251,
    lng: 32.8368,
    uploaderId: 'u2',
    date: '2024-05-12',
    year: 1944,
    tags: ['Ankara', 'Cumhuriyet', 'Mimari'],
    views: 950,
    comments: []
  },
  {
    id: 'p3',
    title: 'Sultanahmet Meydanı (1920)',
    description: 'Cumhuriyet öncesi son yıllar.',
    imageUrl: '/images/sultanahmet_1920.png',
    lat: 41.0054,
    lng: 28.9768,
    uploaderId: 'u1',
    date: '2024-05-08',
    year: 1920,
    tags: ['İstanbul', 'Meydan', 'Cami'],
    views: 2100,
    comments: []
  }
];
