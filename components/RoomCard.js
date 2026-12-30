'use client';

const STATUS_STYLES = {
  occupied: 'bg-blue-100 text-blue-800 border-blue-200',
  dirty: 'bg-amber-100 text-amber-800 border-amber-200',
  ready: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

export default function RoomCard({ room, onSelect }) {
  const pendingTasks = (room.tasks || []).filter((t) => t.status === 'pending');
  const badgeStyle =
    STATUS_STYLES[room.status] || 'bg-slate-100 text-slate-800 border-slate-200';

  return (
    <button
      type="button"
      onClick={() => onSelect(room)}
      className="w-full text-left bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md hover:border-slate-300 transition-all focus:outline-none focus:ring-2 focus:ring-slate-400"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-lg font-semibold text-slate-900">
          Room {room.roomNumber}
        </span>
        <span
          className={`text-xs font-medium px-2.5 py-1 rounded-full border capitalize ${badgeStyle}`}
        >
          {room.status}
        </span>
      </div>

      <div className="space-y-1.5 text-sm text-slate-600">
        {room.guestName && (
          <p>
            <span className="font-medium text-slate-700">Guest:</span>{' '}
            {room.guestName}
          </p>
        )}

        <p>
          <span className="font-medium text-slate-700">Cleaner:</span>{' '}
          {room.assignedCleaner ? room.assignedCleaner.name : 'Unassigned'}
        </p>

        <p>
          <span className="font-medium text-slate-700">Pending tasks:</span>{' '}
          {pendingTasks.length > 0 ? (
            <span className="text-amber-700 font-medium">
              {pendingTasks.length} ({pendingTasks[0].title})
            </span>
          ) : (
            <span className="text-slate-400">None</span>
          )}
        </p>
        
      </div>
    </button>
  );
}
