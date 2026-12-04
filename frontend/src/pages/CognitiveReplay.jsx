import { useEffect, useState } from 'react';
import { History, Mic, ClipboardCheck, Clock } from 'lucide-react';
import { getReplayEvents } from '../services/api';

function formatTimestamp(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function CognitiveReplay() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getReplayEvents()
      .then((replay) => {
        if (active) setEvents(replay);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load replay events.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Traceable Learning Evidence
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Cognitive Replay Timeline</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Chronological record of learning events persisted by the backend.
          </p>
        </div>
        <History className="w-6 h-6 text-indigo-600" />
      </div>

      {loading && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          Loading saved learning events...
        </div>
      )}
      {!loading && error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-700">
          Unable to load cognitive replay: {error}
        </div>
      )}
      {!loading && !error && events.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No saved learning events yet. Complete a learning session to record evidence.
        </div>
      )}
      {!loading && !error && events.length > 0 && (
        <div className="relative border-l-2 border-indigo-200 ml-3 space-y-5 pl-6">
          {events.map((event) => (
            <div
              key={event.event_id}
              className="relative bg-white border border-slate-200 rounded-xl p-5 shadow-2xs"
            >
              <span className="absolute -left-[35px] top-5 w-4 h-4 rounded-full bg-indigo-600 ring-4 ring-indigo-50" />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                    {event.event_type === 'voice_session_completed' ? (
                      <Mic className="w-3 h-3" />
                    ) : (
                      <ClipboardCheck className="w-3 h-3" />
                    )}
                    {event.event_type}
                  </span>
                  <span className="font-mono text-slate-500">{event.concept_id}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Clock className="w-3.5 h-3.5" /> {formatTimestamp(event.timestamp)}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-2">{event.concept_id}</h3>
              <p className="text-xs text-slate-500 mt-1">
                Session: {event.session_id || 'Not associated with a session'}
              </p>
              <pre className="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded border border-slate-100 whitespace-pre-wrap break-words">
                {JSON.stringify(event.event_data, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
