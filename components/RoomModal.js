'use client';

import { useState } from 'react';

export default function RoomModal({
  room,
  cleaners,
  onClose,
  onActionSuccess,
 
}) {
  const [selectedCleanerId, setSelectedCleanerId] = useState(
    room.assignedCleanerId || ''
  );
  
  const [submitting, setSubmitting] = useState(false); // State to indicate if an action is being submitted
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(''); // State to hold success messages
  const [priority,setPriority]=useState(room.priority||'medium'); 
  async function handleAssignCleaner() {
    if (!selectedCleanerId) {
      setError('Please select a cleaner first.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/rooms/${room.id}/assign`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cleanerId: selectedCleanerId }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to assign cleaner');
      }

      setSuccess('Cleaner assigned.');
      await onActionSuccess(room.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }
  function pending(room) {
    const pend = room.tasks.filter((t) => (t.status === 'pending'));
    console.log('Pending tasks:', pend);
    return pend;
  }
  async function handleCheckIn()
  {
   setSubmitting(true);
    setError('');
    setSuccess('');
    try
    {
      const response=await fetch(`api/rooms/${room.id}/checkin`,{
        method: 'POST',
      });
      const data=await response.json();
      if(!response.ok)
      {
        throw new Error(data.error || 'Failed to check in guest');
      }
       setSuccess(data.message || 'Guest checked in.');
      await onActionSuccess(room.id);
    }
    catch(err)
    {
    setError(err.message);
    }
    finally
    {
    setSubmitting(false);
    }
  }
  async function handleCheckout() {
    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/rooms/${room.id}/checkout`, {
        method: 'POST',
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to check out guest');
      }

      setSuccess(data.message || 'Guest checked out.');
      await onActionSuccess(room.id);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompleteTask(taskId) {
    setSubmitting(true); 
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/tasks/${taskId}/complete`, {
        method: 'PATCH',
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to complete task');
      }

      setSuccess(data.message || 'Task completed.');
      await onActionSuccess(room.id);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-xl font-bold text-slate-900">
              Room {room.roomNumber}
            </h3>
            <p className="text-xs text-slate-500">
              Last updated: {new Date(room.updatedAt).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose} //onClose callback to close the modal
            className="px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 bg-slate-100 rounded-lg"
          >
            Close
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2 rounded-lg">
            {success}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 text-sm bg-slate-50 p-3 rounded-lg">
          <div>
            <span className="text-slate-500 block text-xs">Status</span>
            <span className="font-semibold capitalize text-slate-900">
              {room.status}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-xs">Guest</span>
            <span className="font-semibold text-slate-900">
              {room.guestName || 'None'}
            </span>
          </div>
        </div>

        {/* Assign Cleaner */}
        <div className="space-y-2">
          <label
            htmlFor="cleaner-select"
            className="block text-sm font-medium text-slate-700"
          >
            Assigned Cleaner
          </label>
          <div className="flex gap-2">
            <select
              id="cleaner-select"
              value={selectedCleanerId}
              onChange={(e) => setSelectedCleanerId(e.target.value)}
              disabled={submitting}
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              <option value="">-- Select cleaner --</option>
              {cleaners.map((cleaner) => (
                <option key={cleaner.id} value={cleaner.id}>
                  {cleaner.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAssignCleaner}
              disabled={submitting || !selectedCleanerId}
              className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              Assign
            </button>
            
          </div>
        </div>

        {/* Check Out Action */}
        {room.status === 'occupied' && (
          <div className="pt-1">
            <button
              type="button"
              onClick={handleCheckout}
              disabled={submitting}
              className="w-full py-2.5 text-sm font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 transition-colors"
            >
              Check Out Guest
            </button>
          </div>
        )}
        {/* Check In Action */}
        {room.status=='ready' && (
        <div className="pt-1">
            <button
              type="button"
              onClick={handleCheckIn}
              disabled={submitting}
              className="w-full py-2.5 text-sm font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 transition-colors"
            >
              Check In Guest
            </button>
          </div>  
        )}
       
        {/* Tasks List */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <h4 className="text-sm font-semibold text-slate-800">Tasks</h4>
          {!room.tasks || room.tasks.length === 0 ? (
            <p className="text-sm text-slate-400">No tasks for this room.</p>
          ) : (
            <ul className="space-y-2">
              {pending(room).map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-3 border border-slate-200 rounded-lg p-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">{task.title}</p>
                    <p className="text-xs text-slate-500 capitalize">
                      {task.type.replace('_', ' ')} • {task.status}
                    </p>
                  </div>
                  {task.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleCompleteTask(task.id)}
                      disabled={submitting}
                      className="px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 shrink-0"
                    >
                      Complete
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
