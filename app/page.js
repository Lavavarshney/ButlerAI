'use client';

import { useEffect, useState } from 'react';
import RoomCard from '@/components/RoomCard';
import RoomModal from '@/components/RoomModal';
import GuestRequestsPanel from '@/components/GuestRequestsPanel';
import ManagerDashboard from '@/components/ManagerDashboard';

const STATUS_GROUPS = [
  { key: 'occupied', title: 'Occupied', dotColor: 'bg-blue-500' },
  { key: 'dirty', title: 'Dirty', dotColor: 'bg-amber-500' },
  { key: 'ready', title: 'Ready', dotColor: 'bg-emerald-500' },
];

export default function DashboardPage() {
  const [rooms, setRooms] = useState([]); // State to hold the list of rooms
  const [cleaners, setCleaners] = useState([]); // State to hold the list of cleaners
  const [guestRequests, setGuestRequests] = useState([]);
  const [loading, setLoading] = useState(true); // State to indicate if data is being loaded
  const [error, setError] = useState('');
  const [banner, setBanner] = useState(null); // State to hold banner messages for user feedback
  const [showSimulator, setShowSimulator] = useState(false); // State to toggle the visibility of the booking event simulator
  const [viewMode, setViewMode] = useState('manager');
  const [floorFilter, setFloorFilter] = useState('all');
  const [onlyUnassignedDirty, setOnlyUnassignedDirty] = useState(false);
  const [cleanerFilter, setCleanerFilter] = useState(null);
  const [search,setSearch]=useState('');
  const [dialog, setDialog] = useState(['occupied','dirty','ready']);
  const [selectedCategory, setSelectedCategory] = useState('all');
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
    if(rooms.length===0)
    setLoading(true);
    setError('');
    try {
      const [roomsRes, cleanersRes, requestsRes] = await Promise.all([
        fetch('/api/rooms'), // Fetch the list of rooms from the API
        fetch('/api/cleaners'),
        fetch('/api/guest-requests'),
      ]);
      const roomsData = await roomsRes.json(); // Parse the response as JSON
      const cleanersData = await cleanersRes.json();
      const requestsData = await requestsRes.json();

      if (!roomsRes.ok) {
        throw new Error(roomsData.error || 'Failed to load rooms');
      }

      const loadedRooms = roomsData.rooms || []; // Ensure we have an array of rooms, defaulting to an empty array if none are returned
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
   const filteredrooms=rooms.filter((r)=> r.roomNumber.includes(search))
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
 
  function pendingTasks(rooms)
  {
    let count=0;
  for(const room of rooms)
  {
   const pendingtasks=room.tasks.filter((t)=>{if(t.status==='pending') count++;});
  }
  return count;
  }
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
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
              {[
                { key: 'manager', label: 'Manager' },
                { key: 'rooms', label: 'Staff' },
                { key: 'guest', label: 'Guest' },
              ].map((role) => (
                <button
                  key={role.key}
                  type="button"
                  onClick={() => {
                    setViewMode(role.key);
                    setShowSimulator(false);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    viewMode === role.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {role.label}
                </button>
              ))}
            </div>
            {viewMode === 'rooms' && (
              <button
                type="button"
                onClick={() => setShowSimulator((prev) => !prev)}
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                {showSimulator ? 'Hide Simulator' : 'Event Simulator'}
              </button>
            )}
            <button
              type="button"
              onClick={() => fetchDashboardData()} // Refresh the dashboard data when clicked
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

        {!loading && !error && rooms.length > 0 && viewMode === 'manager' && (
          <ManagerDashboard
            rooms={rooms}
            cleaners={cleaners}
            guestRequests={guestRequests}
            onOpenFloor={(floor) => {
              setFloorFilter(floor);
              setOnlyUnassignedDirty(false);
              setCleanerFilter(null);
              setViewMode('rooms');
            }}
            onOpenUnassignedDirty={() => {
              setFloorFilter('all');
              setOnlyUnassignedDirty(true);
              setCleanerFilter(null);
              setViewMode('rooms');
            }}
            onOpenCleaner={(cleaner) => {
              setFloorFilter('all');
              setOnlyUnassignedDirty(false);
              setCleanerFilter(cleaner);
              setViewMode('rooms');
            }}
            onOpenRoomBoard={() => {
              setFloorFilter('all');
              setOnlyUnassignedDirty(false);
              setCleanerFilter(null);
              setViewMode('rooms');
            }}
            onRefresh={() => fetchDashboardData()}
          />
        )}

        {!loading && !error && viewMode === 'guest' && (
          <div className="max-w-xl mx-auto">
            <GuestRequestsPanel
              guestRequests={guestRequests}
              onRefresh={() => fetchDashboardData()}
              mode="guest"
            />
          </div>
        )}

        {!loading && !error && rooms.length > 0 && viewMode === 'rooms' && (
          <div className="space-y-8">
            <GuestRequestsPanel
              guestRequests={guestRequests}
              onRefresh={() => fetchDashboardData()}
              mode="staff"
            />
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 shadow-sm">
              <input
                type="text"
                placeholder="Search room # (e.g. 101, 305)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                <option value="all">All Statuses</option>
                <option value="occupied">Occupied</option>
                <option value="dirty">Dirty</option>
                <option value="ready">Ready</option>
              </select>
            </div>
            {(floorFilter !== 'all' || onlyUnassignedDirty || cleanerFilter) && (
              <div className="flex items-center gap-2 text-sm">
                <span className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-xs font-medium">
                  {onlyUnassignedDirty
                    ? 'Showing Unassigned Dirty Rooms'
                    : cleanerFilter
                    ? `Showing rooms assigned to ${cleanerFilter.name}`
                    : `Showing Floor ${floorFilter}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFloorFilter('all');
                    setOnlyUnassignedDirty(false);
                    setCleanerFilter(null);
                  }}
                  className="text-xs text-slate-600 underline hover:text-slate-900"
                >
                  Show all rooms
                </button>
              </div>
            )}
            {STATUS_GROUPS.filter(
              (group) => selectedCategory === 'all' || group.key === selectedCategory
            ).map((group) => { // Iterate over each status group to display rooms accordingly
             
              const groupRooms = rooms.filter(
                (r) =>
                  r.status === group.key &&
                  (floorFilter === 'all' || r.roomNumber[0] === floorFilter) &&
                  (!onlyUnassignedDirty || (r.status === 'dirty' && !r.assignedCleanerId)) &&
                  (!cleanerFilter || r.assignedCleanerId === cleanerFilter.id) &&
                  r.roomNumber.includes(search.trim())
              ); // Filter rooms based on status, floor, unassigned-dirty, cleaner, and search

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
