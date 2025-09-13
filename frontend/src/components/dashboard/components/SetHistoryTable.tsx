import type { SetHistory } from '../types';

interface SetHistoryTableProps {
  setHistory: SetHistory[];
}

export const SetHistoryTable = ({ setHistory }: SetHistoryTableProps) => {
  return (
    <div className="bg-gray-50 rounded-lg border border-gray-200">
      <div className="p-4 md:p-3 border-b border-gray-200">
        <h3 className="text-lg md:text-base font-semibold text-gray-900">Set History</h3>
      </div>

      {/* Mobile Table */}
      <div className="block md:hidden overflow-x-auto">
        <table className="w-full">
          <thead className="bg-white">
            <tr className="border-b border-gray-200">
              <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Date</th>
              <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Duration</th>
              <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Songs</th>
              <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Location</th>
              <th className="px-3 py-3 text-left text-sm font-medium text-gray-900">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {setHistory.map((set) => (
              <tr key={set.id} className="border-b border-gray-200 last:border-b-0">
                <td className="px-3 py-3 text-sm text-gray-900">{set.date}</td>
                <td className="px-3 py-3 text-sm text-gray-500">{set.duration}</td>
                <td className="px-3 py-3 text-sm text-gray-500">{set.songs}</td>
                <td className="px-3 py-3 text-sm text-gray-500">{set.location}</td>
                <td className="px-3 py-3">
                  <button className="text-blue-600 hover:text-blue-800 text-sm">
                    View Report
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block">
        <table className="w-full">
          <thead className="bg-white">
            <tr className="border-b border-gray-200">
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Date</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Duration</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Songs</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Location</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-gray-900">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {setHistory.map((set) => (
              <tr key={set.id} className="border-b border-gray-200 last:border-b-0">
                <td className="px-4 py-3 text-sm text-gray-900">{set.date}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{set.duration}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{set.songs}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{set.location}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button className="text-blue-600 hover:text-blue-800 text-sm">View Report</button>
                    <button className="text-blue-600 hover:text-blue-800 text-sm">Export PDF</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {setHistory.length === 0 && (
        <div className="p-6 md:p-4 text-center text-gray-500">
          <p className="text-sm md:text-sm">No set history available.</p>
        </div>
      )}
    </div>
  );
}; 