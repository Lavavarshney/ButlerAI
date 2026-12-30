'use client';

import { useState } from 'react';

export default function GuestRequestsPanel({
  guestRequests,
  onRefresh,
  mode = 'both',
}) {
  const [message, setMessage] = useState('');
  const [submittingId, setSubmittingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [roomOverrides, setRoomOverrides] = useState({});

  const pendingRequests = guestRequests.filter(
    (req) => req.reviewStatus === 'pending'
  );

  async function handleSubmitRequest(e) {
    e.preventDefault(); // Prevent the default form submission behavior
    if (!message.trim()) return;

    setSubmittingId('submit-form');
    setFeedback({ type: '', text: '' });

    try {
      const response = await fetch('/api/guest-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit request');
      }

      setMessage('');
      setFeedback({
        type: data.warning ? 'warning' : 'success',
        text: data.warning || 'Guest request submitted for staff review.',
      });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmittingId(null);
    }
  }
  
   
 const reviewedRequests = guestRequests.filter(
  (req) => req.reviewStatus !== 'pending'
);
  async function handleReview(reqId, action) {
    setSubmittingId(reqId);
    setFeedback({ type: '', text: '' });

    try {
      const response = await fetch(`/api/guest-requests/${reqId}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          roomNumber: roomOverrides[reqId] || undefined,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Failed to ${action} request`);
      }

      setFeedback({ type: 'success', text: data.message });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          {mode === 'guest' ? 'Request Housekeeping' : mode === 'staff' ? 'AI Guest Requests Queue' : 'Guest Requests (AI Assistant)'}
        </h2>
        <p className="text-sm text-slate-500">
          {mode === 'guest'
            ? 'Tell us what you need (e.g., extra towels, toiletries, or skip cleaning) and include your room number.'
            : 'Review AI-parsed guest requests before creating actual room tasks.'}
        </p>
      </div>

      {mode !== 'staff' && (
      <form onSubmit={handleSubmitRequest} className="space-y-3">
        <textarea
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder='e.g. "Room 101: Can I have extra towels, and please skip cleaning today."'
          disabled={submittingId === 'submit-form'}
          className="w-full border border-slate-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
          maxLength={200}
       />
        <button
          type="submit"
          disabled={submittingId === 'submit-form' || !message.trim()}
          className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50"
        >
          {submittingId === 'submit-form' ? 'Submitting...' : 'Submit Guest Request'}
        </button>
        <p>{message.length}/200</p>
      </form>
      )}
      {mode !== 'guest' && reviewedRequests.length > 0 && (
        <div className="text-sm text-slate-500">
          {reviewedRequests.map((rec) => (
            <div key={rec.id}>{rec.rawMessage} request</div>
          ))} 
        </div>
      )}
      {feedback.text && (
        <div
          className={`text-sm px-3 py-2 rounded-lg border ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : feedback.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          {feedback.text}
        </div>
      )}
    
      {mode !== 'guest' && (
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <h3 className="text-sm font-semibold text-slate-800">
          Pending Staff Review ({pendingRequests.length})
        </h3>

        {pendingRequests.length === 0 ? (
          <p className="text-sm text-slate-400">
            No pending guest requests to review.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-900">
                    &ldquo;{req.rawMessage}&rdquo;
                  </span>
                  {req.needsClarification && (
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      Needs clarification
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    <span className="font-medium">Room:</span>{' '}
                    {req.roomNumber || 'Not specified'}
                  </p>
                  <p>
                    <span className="font-medium">Suggested action:</span>{' '}
                    {req.requestedAction || 'Manual review'}
                  </p>
                  {req.taskOrNote && (
                    <p>
                      <span className="font-medium">Note:</span>{' '}
                      {req.taskOrNote}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {!req.roomNumber && (
                    <input
                      type="text"
                      placeholder="Room # (e.g. 101)"
                      value={roomOverrides[req.id] || ''}
                      onChange={(e) =>
                        setRoomOverrides((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs w-36 bg-white"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => handleReview(req.id, 'approve')}
                    disabled={submittingId === req.id}
                    className="px-3 py-1.5 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview(req.id, 'reject')}
                    disabled={submittingId === req.id}
                    className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </section>
  );
}
