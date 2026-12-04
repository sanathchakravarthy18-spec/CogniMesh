import { useEffect, useState } from 'react';
import { BookOpenCheck, Plus, Sparkles, Users } from 'lucide-react';
import {
  addGradebookStudent,
  createGradebookClass,
  createGradebookItem,
  getGradebookClass,
  getGradebookClasses,
  requestGradeSuggestion,
  saveGradebookGrade,
} from '../services/api';

function gradeFor(percentage) {
  if (percentage >= 90) return 'A';
  if (percentage >= 80) return 'B';
  if (percentage >= 70) return 'C';
  if (percentage >= 60) return 'D';
  return 'F';
}

function gradeKey(itemId, studentId) {
  return `${itemId}:${studentId}`;
}

export default function FacultyGradebook() {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [classDetail, setClassDetail] = useState(null);
  const [activeItemId, setActiveItemId] = useState('');
  const [drafts, setDrafts] = useState({});
  const [refreshToken, setRefreshToken] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [classForm, setClassForm] = useState({ name: '', subject: '', term: '' });
  const [studentForm, setStudentForm] = useState({ student_id: '', full_name: '' });
  const [itemForm, setItemForm] = useState({ title: '', max_marks: '100', rubric: '' });

  useEffect(() => {
    let active = true;
    getGradebookClasses()
      .then((data) => {
        if (!active) return;
        setClasses(data);
        if (data.length) setSelectedClassId(String(data[0].id));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load classes.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedClassId) return undefined;

    let active = true;
    getGradebookClass(selectedClassId)
      .then((data) => {
        if (!active) return;
        setClassDetail(data);
        setClasses((current) => current.map((classroom) => (
          classroom.id === data.id
            ? {
                ...classroom,
                student_count: data.student_count,
                item_count: data.item_count,
              }
            : classroom
        )));
        setActiveItemId((current) => (
          data.items.some((item) => String(item.id) === String(current))
            ? current
            : String(data.items[0]?.id || '')
        ));
        const nextDrafts = {};
        data.items.forEach((item) => {
          item.grades.forEach((grade) => {
            nextDrafts[gradeKey(item.id, grade.student_id)] = {
              marks_awarded: grade.marks_awarded ?? '',
              submission_text: grade.submission_text,
              feedback: grade.feedback,
              ai_suggested_marks: grade.ai_suggested_marks,
              ai_feedback: grade.ai_feedback,
            };
          });
        });
        setDrafts((current) => ({ ...current, ...nextDrafts }));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load class gradebook.');
      });

    return () => {
      active = false;
    };
  }, [selectedClassId, refreshToken]);

  const updateDraft = (key, field, value) => {
    setDrafts((current) => ({
      ...current,
      [key]: { ...current[key], [field]: value },
    }));
  };

  const createClass = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      const created = await createGradebookClass(classForm);
      setClasses((current) => [...current, created]);
      setClassDetail(null);
      setDrafts({});
      setSelectedClassId(String(created.id));
      setClassForm({ name: '', subject: '', term: '' });
      setNotice('Class created.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to create class.');
    }
  };

  const addStudent = async (event) => {
    event.preventDefault();
    if (!selectedClassId) return;
    setError('');
    setNotice('');
    try {
      await addGradebookStudent(selectedClassId, studentForm);
      setStudentForm({ student_id: '', full_name: '' });
      setRefreshToken((current) => current + 1);
      setNotice('Student added to the class roster.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to add student.');
    }
  };

  const addItem = async (event) => {
    event.preventDefault();
    if (!selectedClassId) return;
    setError('');
    setNotice('');
    try {
      await createGradebookItem(selectedClassId, itemForm);
      setItemForm({ title: '', max_marks: '100', rubric: '' });
      setRefreshToken((current) => current + 1);
      setNotice('Assessment added to the gradebook.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to create assessment.');
    }
  };

  const saveGrade = async (studentId) => {
    if (!activeItem) return;
    const key = gradeKey(activeItem.id, studentId);
    const draft = drafts[key] || {};
    setBusyKey(key);
    setError('');
    setNotice('');
    try {
      const saved = await saveGradebookGrade({
        grade_item_id: activeItem.id,
        student_id: studentId,
        marks_awarded: draft.marks_awarded === '' ? null : draft.marks_awarded,
        submission_text: draft.submission_text || '',
        feedback: draft.feedback || '',
      });
      updateDraft(key, 'marks_awarded', saved.marks_awarded ?? '');
      setClassDetail((current) => current && ({
        ...current,
        items: current.items.map((item) => {
          if (item.id !== activeItem.id) return item;
          const hasGrade = item.grades.some((grade) => grade.student_id === studentId);
          return {
            ...item,
            grades: hasGrade
              ? item.grades.map((grade) => (
                  grade.student_id === studentId ? saved : grade
                ))
              : [...item.grades, saved],
          };
        }),
      }));
      setNotice(`Grade saved for ${studentId}.`);
    } catch (requestError) {
      setError(requestError.message || 'Unable to save grade.');
    } finally {
      setBusyKey('');
    }
  };

  const suggestGrade = async (studentId) => {
    if (!activeItem) return;
    const key = gradeKey(activeItem.id, studentId);
    const submission = drafts[key]?.submission_text || '';
    setBusyKey(key);
    setError('');
    setNotice('');
    try {
      const suggestion = await requestGradeSuggestion({
        grade_item_id: activeItem.id,
        student_id: studentId,
        submission_text: submission,
      });
      setDrafts((current) => ({
        ...current,
        [key]: {
          ...current[key],
          submission_text: suggestion.submission_text,
          ai_suggested_marks: suggestion.ai_suggested_marks,
          ai_feedback: suggestion.ai_feedback,
        },
      }));
      setNotice(`AI suggestion ready for ${studentId}. Review it before saving a final mark.`);
    } catch (requestError) {
      setError(requestError.message || 'Unable to get AI grading suggestion.');
    } finally {
      setBusyKey('');
    }
  };

  const activeItem = classDetail?.items.find(
    (item) => String(item.id) === String(activeItemId)
  );

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-6 lg:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Faculty tools</span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Class Gradebook</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage class rosters, record marks, and review rubric-based AI suggestions.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <Sparkles className="h-4 w-4 shrink-0" />
          AI marks are suggestions; faculty must review and save final grades.
        </div>
      </header>

      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
        Demo mode: faculty sign-in is not authenticated and gradebook APIs do not enforce class access.
        Do not enter identifiable student records until backend authentication and authorization are enabled.
      </p>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <section className="grid gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <BookOpenCheck className="h-4 w-4 text-indigo-600" /> Select or create a class
          </h2>
          <label htmlFor="gradebook-class" className="mt-4 block text-xs font-semibold text-slate-600">
            Class
          </label>
          <select
            id="gradebook-class"
            value={selectedClassId}
            onChange={(event) => {
              setClassDetail(null);
              setDrafts({});
              setError('');
              setSelectedClassId(event.target.value);
            }}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">Select a class</option>
            {classes.map((classroom) => (
              <option key={classroom.id} value={classroom.id}>
                {classroom.name} · {classroom.subject}
              </option>
            ))}
          </select>

          <form onSubmit={createClass} className="mt-5 grid gap-3 sm:grid-cols-2">
            <input
              aria-label="Class name"
              placeholder="Class name (e.g. CS 201 - A)"
              value={classForm.name}
              onChange={(event) => setClassForm({ ...classForm, name: event.target.value })}
              maxLength={120}
              required
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              aria-label="Subject"
              placeholder="Subject"
              value={classForm.subject}
              onChange={(event) => setClassForm({ ...classForm, subject: event.target.value })}
              maxLength={200}
              required
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              aria-label="Term"
              placeholder="Term (optional)"
              value={classForm.term}
              onChange={(event) => setClassForm({ ...classForm, term: event.target.value })}
              maxLength={60}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
            />
            <button className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 sm:col-span-2">
              <Plus className="h-4 w-4" /> Create class
            </button>
          </form>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={addStudent} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Users className="h-4 w-4 text-indigo-600" /> Class roster
            </h2>
            <p className="mt-1 text-xs text-slate-500">Add a student using their class ID and name.</p>
            <div className="mt-4 space-y-3">
              <input
                aria-label="Student ID"
                placeholder="Student ID"
                value={studentForm.student_id}
                onChange={(event) => setStudentForm({ ...studentForm, student_id: event.target.value })}
                maxLength={100}
                required
                disabled={!selectedClassId}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                aria-label="Student full name"
                placeholder="Student full name"
                value={studentForm.full_name}
                onChange={(event) => setStudentForm({ ...studentForm, full_name: event.target.value })}
                maxLength={150}
                required
                disabled={!selectedClassId}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                disabled={!selectedClassId}
                className="w-full rounded-lg border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Add student
              </button>
            </div>
          </form>

          <form onSubmit={addItem} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-base font-semibold text-slate-900">Add assessment</h2>
            <p className="mt-1 text-xs text-slate-500">Set the maximum marks and criteria used for AI assistance.</p>
            <div className="mt-4 space-y-3">
              <input
                aria-label="Assessment title"
                placeholder="Assessment title"
                value={itemForm.title}
                onChange={(event) => setItemForm({ ...itemForm, title: event.target.value })}
                maxLength={160}
                required
                disabled={!selectedClassId}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                aria-label="Maximum marks"
                type="number"
                min="0.01"
                max="99999.99"
                step="0.01"
                value={itemForm.max_marks}
                onChange={(event) => setItemForm({ ...itemForm, max_marks: event.target.value })}
                required
                disabled={!selectedClassId}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <textarea
                aria-label="Grading rubric"
                placeholder="Grading rubric and criteria"
                value={itemForm.rubric}
                onChange={(event) => setItemForm({ ...itemForm, rubric: event.target.value })}
                maxLength={6000}
                rows={3}
                required
                disabled={!selectedClassId}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                disabled={!selectedClassId}
                className="w-full rounded-lg border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Add assessment
              </button>
            </div>
          </form>
        </div>
      </section>

      {loading && <p className="text-sm text-slate-500">Loading classes...</p>}
      {classDetail && (
        <>
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{classDetail.name}</h2>
              <p className="text-sm text-slate-500">
                {classDetail.subject}{classDetail.term ? ` · ${classDetail.term}` : ''}
              </p>
            </div>
            <div className="flex gap-5 text-sm">
              <span><strong>{classDetail.student_count}</strong> students</span>
              <span><strong>{classDetail.item_count}</strong> assessments</span>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Marking workspace</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Enter a written response for AI assistance, or record marks manually. Final marks are always faculty-controlled.
                </p>
              </div>
              <div className="min-w-60">
                <label htmlFor="gradebook-item" className="block text-xs font-semibold text-slate-600">Assessment</label>
                <select
                  id="gradebook-item"
                  value={activeItemId}
                  onChange={(event) => setActiveItemId(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">Select assessment</option>
                  {classDetail.items.map((item) => (
                    <option key={item.id} value={item.id}>{item.title} · /{item.max_marks}</option>
                  ))}
                </select>
              </div>
            </div>

            {!classDetail.items.length && (
              <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                Add an assessment with its marking rubric to begin recording grades.
              </p>
            )}
            {classDetail.items.length > 0 && !classDetail.students.length && (
              <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                Add students to the class roster to start grading.
              </p>
            )}

            {activeItem && classDetail.students.length > 0 && (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-3">Student</th>
                      <th className="px-3 py-3">Marks / {activeItem.max_marks}</th>
                      <th className="px-3 py-3">Written response for AI assistance</th>
                      <th className="px-3 py-3">Faculty feedback</th>
                      <th className="px-3 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classDetail.students.map((student) => {
                      const key = gradeKey(activeItem.id, student.student_id);
                      const draft = drafts[key] || {};
                      const busy = busyKey === key;
                      return (
                        <tr key={student.student_id} className="border-b border-slate-100 align-top">
                          <td className="px-3 py-4">
                            <p className="font-semibold text-slate-900">{student.full_name}</p>
                            <p className="mt-1 text-xs text-slate-500">{student.student_id}</p>
                          </td>
                          <td className="px-3 py-4">
                            <input
                              aria-label={`Marks for ${student.full_name}`}
                              type="number"
                              min="0"
                              max={activeItem.max_marks}
                              step="0.01"
                              value={draft.marks_awarded ?? ''}
                              onChange={(event) => updateDraft(key, 'marks_awarded', event.target.value)}
                              className="w-28 rounded-lg border border-slate-200 px-2 py-2"
                            />
                            {draft.ai_suggested_marks !== null && draft.ai_suggested_marks !== undefined && (
                              <div className="mt-2 text-xs text-indigo-700">
                                AI: {draft.ai_suggested_marks}/{activeItem.max_marks}
                                <button
                                  type="button"
                                  onClick={() => updateDraft(key, 'marks_awarded', draft.ai_suggested_marks)}
                                  className="ml-1 underline"
                                >
                                  Use
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-4">
                            <textarea
                              aria-label={`Written response from ${student.full_name}`}
                              rows={4}
                              maxLength={12000}
                              value={draft.submission_text || ''}
                              onChange={(event) => updateDraft(key, 'submission_text', event.target.value)}
                              placeholder="Paste or enter the student's response"
                              className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs"
                            />
                            {draft.ai_feedback && (
                              <p className="mt-2 whitespace-pre-wrap rounded-lg bg-indigo-50 p-2 text-xs text-indigo-900">
                                {draft.ai_feedback}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-4">
                            <textarea
                              aria-label={`Faculty feedback for ${student.full_name}`}
                              rows={4}
                              maxLength={6000}
                              value={draft.feedback || ''}
                              onChange={(event) => updateDraft(key, 'feedback', event.target.value)}
                              placeholder="Optional feedback"
                              className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs"
                            />
                          </td>
                          <td className="space-y-2 px-3 py-4">
                            <button
                              type="button"
                              disabled={busy || !draft.submission_text?.trim()}
                              onClick={() => suggestGrade(student.student_id)}
                              className="w-full rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busy ? 'Working...' : 'Suggest with AI'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => saveGrade(student.student_id)}
                              className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Save final mark
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-lg font-semibold text-slate-900">Current class standing</h2>
            <p className="mt-1 text-xs text-slate-500">Percentages use only assessments with marks entered so far.</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-3">Student</th>
                    <th className="px-3 py-3">Marks recorded</th>
                    <th className="px-3 py-3">Current percentage</th>
                    <th className="px-3 py-3">Current grade</th>
                  </tr>
                </thead>
                <tbody>
                  {classDetail.students.map((student) => {
                    const scored = classDetail.items
                      .map((item) => ({
                        item,
                        grade: item.grades.find((grade) => grade.student_id === student.student_id),
                      }))
                      .filter(({ grade }) => grade?.marks_awarded !== null && grade?.marks_awarded !== undefined);
                    const earned = scored.reduce(
                      (total, { grade }) => total + Number(grade.marks_awarded),
                      0
                    );
                    const possible = scored.reduce(
                      (total, { item }) => total + Number(item.max_marks),
                      0
                    );
                    const percentage = possible ? (earned / possible) * 100 : null;
                    return (
                      <tr key={student.student_id} className="border-b border-slate-100">
                        <td className="px-3 py-3 font-medium text-slate-900">{student.full_name}</td>
                        <td className="px-3 py-3">{possible ? `${earned.toFixed(2)} / ${possible.toFixed(2)}` : 'No marks yet'}</td>
                        <td className="px-3 py-3">{percentage === null ? '—' : `${percentage.toFixed(1)}%`}</td>
                        <td className="px-3 py-3 font-semibold">{percentage === null ? 'Pending' : gradeFor(percentage)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {!loading && !classes.length && !classDetail && (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
          Create a class to start managing its roster and grades.
        </p>
      )}
    </div>
  );
}
