'use client';

import { useState } from 'react';

const QUICK_PROMPTS = [
  'Which floor is behind schedule?',
  'Any unassigned dirty rooms?',
  'Who can take urgent rooms?',
];

export default function ManagerDashboard({
  rooms,
  cleaners,
  guestRequests,
  onOpenFloor,
  onOpenUnassignedDirty,
  onOpenCleaner,
  onOpenRoomBoard,
  onRefresh,
}) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [rebalancing, setRebalancing] = useState(false);
  const [rebalanceMsg, setRebalanceMsg] = useState('');

  const totalRooms = rooms.length;
  const readyRooms = rooms.filter((r) => r.status === 'ready').length;
  const dirtyRooms = rooms.filter((r) => r.status === 'dirty').length;
  const occupiedRooms = rooms.filter((r) => r.status === 'occupied').length;
  const readyPct = totalRooms > 0 ? Math.round((readyRooms / totalRooms) * 100) : 0;
  const unassignedDirty = rooms.filter((r) => r.status === 'dirty' && !r.assignedCleanerId);
  const pendingAI = guestRequests.filter((r) => r.reviewStatus === 'pending').length;

  // Group rooms live by floor (first digit of roomNumber: "101" -> "1")
  const floorNumbers = [...new Set(rooms.map((r) => r.roomNumber[0]))].sort();
  const floorStats = floorNumbers.map((floor) => {
    const floorRooms = rooms.filter((r) => r.roomNumber[0] === floor);
    const ready = floorRooms.filter((r) => r.status === 'ready').length;
    const dirty = floorRooms.filter((r) => r.status === 'dirty').length;
    const occupied = floorRooms.filter((r) => r.status === 'occupied').length;
    const unassigned = floorRooms.filter((r) => r.status === 'dirty' && !r.assignedCleanerId).length;
    const pct = floorRooms.length > 0 ? Math.round((ready / floorRooms.length) * 100) : 0;
    return { floor, total: floorRooms.length, ready, dirty, occupied, unassigned, pct };
  });

  const worstFloor = [...floorStats].sort((a, b) => a.pct - b.pct)[0];
  const bestFloor = [...floorStats].sort((a, b) => b.pct - a.pct)[0];

  // Live cleaner workload from PostgreSQL
  const cleanerStats = cleaners.map((c) => {
    const assignedRooms = rooms.filter((r) => r.assignedCleanerId === c.id);
    const pendingTasks = assignedRooms.reduce(
      (sum, r) => sum + (r.tasks || []).filter((t) => t.status === 'pending').length,
      0
    );
    return { ...c, assignedCount: assignedRooms.length, pendingTasks };
  });

  const overloadedCleaners = cleanerStats.filter((c) => c.pendingTasks >= 8);

  async function handleRebalance() {
    setRebalancing(true);
    setRebalanceMsg('');
    try {
      const res = await fetch('/api/rooms/rebalance', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to rebalance');
      setRebalanceMsg(data.message);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setRebalanceMsg(err.message);
    } finally {
      setRebalancing(false);
    }
  }

  function handleAskButler(promptText) {
    const q = (promptText || question).trim().toLowerCase();
    if (!q) return;

    if (q.includes('floor') || q.includes('behind') || q.includes('slow')) {
      setAnswer(
        worstFloor
          ? `Floor ${worstFloor.floor} is behind schedule: only ${worstFloor.ready}/${worstFloor.total} rooms (${worstFloor.pct}%) are ready, with ${worstFloor.dirty} dirty and ${worstFloor.unassigned} unassigned.`
          : 'No floor data available yet.'
      );
    } else if (q.includes('unassigned') || q.includes('dirty') || q.includes('supply')) {
      setAnswer(
        `There are currently ${unassignedDirty.length} unassigned dirty rooms out of ${dirtyRooms} total dirty rooms. Click any floor below to drill down and assign cleaners.`
      );
    } else if (q.includes('who') || q.includes('urgent') || q.includes('available')) {
      const lightest = [...cleanerStats].sort((a, b) => a.pendingTasks - b.pendingTasks)[0];
      setAnswer(
        lightest
          ? `${lightest.name} currently has the lightest workload (${lightest.pendingTasks} pending tasks across ${lightest.assignedCount} rooms).${bestFloor ? ` Floor ${bestFloor.floor} is also at ${bestFloor.pct}% ready.` : ''}`
          : 'No cleaner data available yet.'
      );
    } else {
      setAnswer(
        `Live Summary: ${readyRooms}/${totalRooms} rooms ready (${readyPct}%), ${occupiedRooms} occupied, ${dirtyRooms} dirty (${unassignedDirty.length} unassigned), and ${pendingAI} AI requests awaiting review.`
      );
    }
    setQuestion(promptText || question);
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Bar (100% live from PostgreSQL) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Rooms Ready
          </p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{readyPct}%</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {readyRooms} / {totalRooms} rooms
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Occupied Rooms
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{occupiedRooms}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Across {floorStats.length} floors
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Dirty / Unassigned
          </p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{dirtyRooms}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {unassignedDirty.length} need a cleaner
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenRoomBoard}
          className="text-left bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-slate-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            AI Requests Pending
          </p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{pendingAI}</p>
          <p className="text-xs text-blue-600 font-medium mt-0.5">
            Open Room Board to review →
          </p>
        </button>
      </section>

      {/* Ask Butler AI Co-Pilot */}
      <section className="bg-slate-900 text-white rounded-xl p-5 space-y-3 shadow-sm">
        <div>
          <h2 className="text-base font-semibold">Ask Butler (AI Co-Pilot)</h2>
          <p className="text-xs text-slate-300">
            Live insights computed across all {totalRooms} rooms in PostgreSQL.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAskButler();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Which floor is behind schedule?"
            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium bg-emerald-500 text-slate-950 rounded-lg hover:bg-emerald-400 transition-colors shrink-0"
          >
            Ask
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleAskButler(prompt)}
              className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 px-2.5 py-1 rounded-full transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        {answer && (
          <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-3 text-sm text-slate-100">
            {answer}
          </div>
        )}
      </section>

      {/* Needs Attention (Live Exceptions) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Needs Attention
          </h2>
          <span className="text-xs text-slate-500">Live exceptions</span>
        </div>

        {rebalanceMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3 py-2 rounded-lg">
            {rebalanceMsg}
          </div>
        )}

        <div className="space-y-2">
          {overloadedCleaners.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50 rounded-lg p-3">
              <div>
                <span className="text-xs font-semibold text-red-700 uppercase">High • Overloaded Staff</span>
                <p className="text-sm text-slate-900 font-medium">
                  {overloadedCleaners.map((c) => `${c.name} (${c.pendingTasks} tasks)`).join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRebalance}
                disabled={rebalancing}
                className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {rebalancing ? 'Rebalancing...' : 'Rebalance Workload'}
              </button>
            </div>
          )}

          {pendingAI > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-blue-200 bg-blue-50 rounded-lg p-3">
              <div>
                <span className="text-xs font-semibold text-blue-700 uppercase">Action • AI Review</span>
                <p className="text-sm text-slate-900 font-medium">
                  {pendingAI} pending AI guest request(s) awaiting staff approval
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenRoomBoard}
                className="px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Review Requests
              </button>
            </div>
          )}
          {worstFloor && worstFloor.dirty > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50 rounded-lg p-3">
              <div>
                <span className="text-xs font-semibold text-red-700 uppercase">High • Bottleneck</span>
                <p className="text-sm text-slate-900 font-medium">
                  Floor {worstFloor.floor}: {worstFloor.dirty} dirty rooms ({worstFloor.unassigned} unassigned)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenFloor(worstFloor.floor)}
                className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Inspect Floor {worstFloor.floor}
              </button>
            </div>
          )}

          {unassignedDirty.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-200 bg-amber-50 rounded-lg p-3">
              <div>
                <span className="text-xs font-semibold text-amber-800 uppercase">Medium • Unassigned</span>
                <p className="text-sm text-slate-900 font-medium">
                  {unassignedDirty.length} dirty rooms have no cleaner assigned yet
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenUnassignedDirty}
                className="px-3 py-1.5 text-xs font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700"
              >
                View Unassigned Dirty Rooms
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 2-Column Drill-Down: Floor Overview + Cleaner Workload */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Floor Overview
            </h2>
            <span className="text-xs text-slate-500">Click a floor to open its rooms</span>
          </div>

          <div className="space-y-3">
            {floorStats.map((f) => {
              const isAlert = f.pct < 50;
              return (
                <button
                  key={f.floor}
                  type="button"
                  onClick={() => setSelectedFloor(f)}
                  className="w-full text-left border border-slate-200 rounded-lg p-3 hover:border-slate-300 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-semibold text-slate-900">Floor {f.floor}</span>
                    <span className={`text-xs font-medium ${isAlert ? 'text-red-600' : 'text-slate-600'}`}>
                      {f.ready}/{f.total} ready ({f.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isAlert ? 'bg-red-500' : f.pct < 75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${f.pct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-1.5">
                    {f.occupied} occupied • {f.dirty} dirty • {f.unassigned} unassigned
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Cleaner Workload
            </h2>
            <span className="text-xs text-slate-500">{cleaners.length} staff active</span>
          </div>

          <div className="space-y-3">
            {cleanerStats.map((c) => {
              const isOverloaded = c.pendingTasks >= 8;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenCleaner(c)}
                  className="w-full text-left flex items-center justify-between border border-slate-200 rounded-lg p-3 hover:border-slate-300 hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500">
                      {c.assignedCount} rooms • {c.pendingTasks} pending tasks
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-full border ${
                      isOverloaded
                        ? 'bg-red-100 text-red-700 border-red-200'
                        : 'bg-emerald-100 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {isOverloaded ? 'Overloaded' : 'Balanced'}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedFloor && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-700">
                Selected <strong>Floor {selectedFloor.floor}</strong> ({selectedFloor.dirty} dirty rooms).
              </span>
              <button
                type="button"
                onClick={() => onOpenFloor(selectedFloor.floor)}
                className="font-medium text-slate-900 underline shrink-0"
              >
                Open Floor {selectedFloor.floor} Rooms
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
