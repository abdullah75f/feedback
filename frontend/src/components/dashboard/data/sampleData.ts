import type { Song, SetHistory } from '../types';

export const sampleSongs: Song[] = [
  {
    id: '1',
    title: 'Summer Vibes',
    isrc: 'USRC17607839',
    duration: '3:24',
    status: 'Verified',
    uploadDate: '2024-01-15'
  },
  {
    id: '2',
    title: 'Night Drive',
    isrc: 'USRC17607840',
    duration: '4:12',
    status: 'Pending',
    uploadDate: '2024-01-14'
  }
];

export const sampleSetHistory: SetHistory[] = [
  {
    id: '1',
    date: '2024-01-10',
    duration: '2:15:30',
    songs: 12,
    location: 'Los Angeles, CA'
  },
  {
    id: '2',
    date: '2024-01-08',
    duration: '1:45:20',
    songs: 8,
    location: 'San Francisco, CA'
  }
]; 