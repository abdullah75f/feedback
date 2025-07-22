import { useState } from 'react';
import type { Song } from '../types';

interface SongsTableProps {
  songs: Song[];
}

export const SongsTable = ({ songs }: SongsTableProps) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSongs = songs.filter(song => 
    song.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    song.isrc.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="bg-white rounded-lg border border-gray-200">
      <div className="p-4 border-b border-gray-200">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h3 className="text-base font-medium text-gray-900">Uploaded Songs</h3>
          <div className="flex flex-col gap-2 md:flex-row md:gap-3">
            <input
              type="text"
              placeholder="Search songs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            />
            <button className="bg-black text-white px-3 py-2 rounded text-sm font-medium hover:bg-gray-800 transition-colors">
              Export CSV
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Title</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">ISRC</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Duration</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {filteredSongs.map((song) => (
              <tr key={song.id} className="border-b border-gray-100 last:border-b-0">
                <td className="px-4 py-4">
                  <div className="font-medium text-gray-900 text-sm">{song.title}</div>
                </td>
                <td className="px-4 py-4 text-sm text-gray-500">{song.isrc}</td>
                <td className="px-4 py-4 text-sm text-gray-500">{song.duration}</td>
                <td className="px-4 py-4">
                  <span
                    className={`px-2 py-1 rounded text-xs font-medium ${
                      song.status === 'Verified'
                        ? 'bg-green-500 text-white'
                        : 'bg-orange-500 text-white'
                    }`}
                  >
                    {song.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredSongs.length === 0 && (
        <div className="p-6 text-center text-gray-500">
          <p className="text-sm">No songs found matching your search.</p>
        </div>
      )}
    </div>
  );
}; 