'use client';

import { useEffect, useState } from 'react';
import RoomCard from '@/components/RoomCard';
import RoomModal from '@/components/RoomModal';
import GuestRequestsPanel from '@/components/GuestRequestsPanel';

const STATUS_GROUPS = [
  { key: 'occupied', title: 'Occupied', dotColor: 'bg-blue-500' },
  { key: 'dirty', title: 'Dirty', dotColor: 'bg-amber-500' },
  { key: 'ready', title: 'Ready', dotColor: 'bg-emerald-500' },
];

export default function DashboardPage() {
  const [rooms, setRooms] = useState([]);
  const [cleaners, setCleaners] = useState([]);
  const [guestRequests, setGuestRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState(null);
  const [showSimulator, setShowSimulator] = useState(false);
  const [eventsJson, setEventsJson] = useState(
    JSON.stringify(
      [
        { event_id: 'e1', type: 'checkout', room: '101', occurred_at: '2027-01-10T10:00:00Z' },
        { event_id: 'e1', type: 'checkout', room: '101', occurred_at: '2027-01-10T10:00:00Z' },
        { event_id: 'e2', type: 'checkin', room: '102', occurred_at: '2027-01-10T14:00:00Z' },
        { event_id: 'e3', type: 'checkout', room: '102', occurred_at: '2027-01-10T09:00:00Z' },
      ],
      null,
      2
    )
  );
  const [selectedRoom, setSelectedRoom] = useState(null);

  async function fetchDashboardData(keepSelectedRoomId = null) {
    setLoading(true);
    setError('');
    try {
      const [roomsRes, cleanersRes, requestsRes] = await Promise.all([
        fetch('/api/rooms'),
        fetch('/api/cleaners'),
        fetch('/api/guest-requests'),
      ]);
      const roomsData = await roomsRes.json();
      const cleanersData = await cleanersRes.json();
      const requestsData = await requestsRes.json();

      if (!roomsRes.ok) {
        throw new Error(roomsData.error || 'Failed to load rooms');
      }

      const loadedRooms = roomsData.rooms || [];
      setRooms(loadedRooms);
      setCleaners(cleanersData.cleaners || []);
      setGuestRequests(requestsData.guestRequests || []);

      if (keepSelectedRoomId) {
        const updated = loadedRooms.find((r) => r.id === keepSelectedRoomId);
        setSelectedRoom(updated || null);
      }
    } catch (err) {
      setError(err.message || 'Something went wrong while loading rooms');
    } finally {
      setLoading(false);
    }
  }

  async function handleSimulateMessyEvents() {
    setError('');
    try {
      const eventsInput = JSON.parse(eventsJson);
      const res = await fetch('/api/booking-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: eventsInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to process messy events');
      await fetchDashboardData();
      const roomResults = (data.updatedRooms || [])
        .map((r) => `Room ${r.roomNumber} → ${r.status}`)
        .join(', ');
      setBanner({
        summary: `Processed ${eventsInput.length} events (skipped ${data.skippedDuplicates} duplicates). Final state: ${roomResults || 'No rooms updated'}.`,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    fetchDashboardData();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Butler AI
            </h1>
            <p className="text-sm text-slate-500">
              Hotel Housekeeping Board
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSimulator((prev) => !prev)}
              className="px-3 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
            >
              {showSimulator ? 'Hide Event Simulator' : 'Booking Event Simulator'}
            </button>
            <button
              type="button"
              onClick={() => fetchDashboardData()}
              className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-8">
        {showSimulator && (
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Booking Event Simulator (Edit JSON &amp; Run)
              </h2>
              <p className="text-xs text-slate-500">
                Test any duplicate or out-of-order events. The backend deduplicates by event_id and sorts by occurred_at.
              </p>
            </div>
            <textarea
              rows={6}
              value={eventsJson}
              onChange={(e) => setEventsJson(e.target.value)}
              className="w-full font-mono text-xs border border-slate-300 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-slate-400"
            />
            <button
              type="button"
              onClick={handleSimulateMessyEvents}
              className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
            >
              Run Booking Events
            </button>
          </section>
        )}
        {banner && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm px-4 py-3 rounded-xl flex items-center justify-between gap-3">
            <span className="font-medium">{banner.summary}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-emerald-700 hover:text-emerald-900 font-medium text-xs shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        {loading && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            Loading rooms...
          </div>
        )}

        {!loading && error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-3">
            <p className="text-red-700 font-medium">{error}</p>
            <button
              type="button"
              onClick={() => fetchDashboardData()}
              className="px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && rooms.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
            No rooms found. Run the database seed script to add sample rooms.
          </div>
        )}

        {!loading && !error && rooms.length > 0 && (
          <div className="space-y-8">
            <GuestRequestsPanel
              guestRequests={guestRequests}
              onRefresh={() => fetchDashboardData()}
            />

            {STATUS_GROUPS.map((group) => {
              const groupRooms = rooms.filter((r) => r.status === group.key);

              return (
                <section key={group.key} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${group.dotColor}`} />
                    <h2 className="text-lg font-semibold text-slate-800">
                      {group.title}
                    </h2>
                    <span className="text-sm text-slate-500">
                      ({groupRooms.length})
                    </span>
                  </div>

                  {groupRooms.length === 0 ? (
                    <p className="text-sm text-slate-400 italic">
                      No {group.title.toLowerCase()} rooms right now.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {groupRooms.map((room) => (
                        <RoomCard
                          key={room.id}
                          room={room}
                          onSelect={setSelectedRoom}
                        />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>

      {selectedRoom && (
        <RoomModal
          room={selectedRoom}
          cleaners={cleaners}
          onClose={() => setSelectedRoom(null)}
          onActionSuccess={(roomId) => fetchDashboardData(roomId)}
        />
      )}
    </div>
  );
}
