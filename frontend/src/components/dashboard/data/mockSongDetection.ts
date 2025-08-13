import type { DetectedSong } from '../types';

// Mock song detection data based on the provided JSON
export const mockDetectedSongs: DetectedSong[] = [
  {
    confidence: 0.41211940558626603,
    song: "Vance_Joy/Mess_Is_Mine",
    t1: 54,
    t2: 289
  },
  {
    confidence: 0.45538623399348716,
    song: "Vance_Joy/Were_Going_Home",
    t1: 359,
    t2: 533
  },
  {
    confidence: 0.26768252237315443,
    song: "Vance_Joy/Saturday_Sun",
    t1: 566,
    t2: 741
  },
  {
    confidence: 0.3737178359530685,
    song: "Vance_Joy/Missing_Piece",
    t1: 766,
    t2: 984
  },
  {
    confidence: 0.4083234555051289,
    song: "Vance_Joy/Georgia",
    t1: 1008,
    t2: 1254
  },
  {
    confidence: 0.350291434418022,
    song: "Vance_Joy/Green_Eyes",
    t1: 1275,
    t2: 1489
  },
  {
    confidence: 0.2747039131989423,
    song: "Vance_Joy/You",
    t1: 1509,
    t2: 1788
  },
  {
    confidence: 0.3415962277328864,
    song: "Vance_Joy/Fire_And_The_Flood",
    t1: 1790,
    t2: 2043
  },
  {
    confidence: 0.37409018692805135,
    song: "Vance_Joy/Lay_It_All_On_Me",
    t1: 2052,
    t2: 2256
  },
  {
    confidence: 0.3965873814936234,
    song: "Vance_Joy/Riptide",
    t1: 2279,
    t2: 2478
  }
];

// Function to simulate API call for song detection
export const simulateSongDetection = (): Promise<DetectedSong[]> => {
  return new Promise((resolve) => {
    // Simulate processing time
    setTimeout(() => {
      resolve(mockDetectedSongs);
    }, 2000);
  });
};
