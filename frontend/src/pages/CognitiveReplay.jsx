import { useEffect, useState } from 'react';
import { History, Mic, ClipboardCheck, Clock } from 'lucide-react';
import { getReplayEvents } from '../services/api';

export default function CognitiveReplay() {
  const [events, setEvents] = useState([]);

  useEffect(() => {
    getReplayEvents().then(setEvents);
  }, []);

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Traceable Learning Evidence
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Cognitive Replay Timeline
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Chronological record of confirmed Voice Learning Agent sessions, assessments, and mastery updates.
          </p>
        </div>
        <History className="w-6 h-6 text-indigo-600" />
      </div>

      {events.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No saved learning events yet. Complete a Voice Learning Agent session to record evidence.
        </div>
      ) : (
        <div className="relative border-l-2 border-indigo-200 ml-3 space-y-5 pl-6">
          {events.map((ev) => (
            <div
              key={ev.event_id}
              className="relative bg-white border border-slate-200 rounded-xl p-5 shadow-2xs"
            >
              <span className="absolute -left-[35px] top-5 w-4 h-4 rounded-full bg-indigo-600 ring-4 ring-indigo-50" />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                    {ev.event_type === 'voice_session' ? (
                      <Mic className="w-3 h-3" />
                    ) : (
                      <ClipboardCheck className="w-3 h-3" />
                    )}
                    {ev.event_type === 'voice_session'
                      ? 'Voice Learning Agent'
                      : 'Adaptive Assessment'}
                  </span>
                  <span className="font-mono text-slate-500">{ev.concept_id}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Clock className="w-3.5 h-3.5" /> {ev.created_at}
                </span>
              </div>

              <h3 className="text-base font-bold text-slate-900 mt-2">
                {ev.concept_title}
              </h3>
              <p className="text-sm text-slate-700 mt-1">{ev.summary}</p>
              <p className="text-xs text-slate-500 mt-2 bg-slate-50 p-2.5 rounded border border-slate-100">
                {ev.details}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}