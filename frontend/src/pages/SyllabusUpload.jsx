import { useState } from 'react';
import { FileUp, CheckCircle2, AlertCircle } from 'lucide-react';

export default function SyllabusUpload() {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState(null);

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-2xs">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center">
            <FileUp className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Syllabus Upload</h1>
            <p className="text-sm text-slate-500">Upload a PDF for syllabus parsing</p>
          </div>
        </div>

        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (!title.trim() || !file) {
              setStatus({ type: 'error', message: 'Enter a title and select a PDF.' });
              return;
            }

            const formData = new FormData();
            formData.append('title', title.trim());
            formData.append('pdf_file', file);

            try {
              const response = await fetch('/api/syllabus/upload/', {
                method: 'POST',
                body: formData,
              });

              if (!response.ok) {
                const data = await response.json().catch(() => null);
                throw new Error(data?.detail || 'Upload failed.');
              }

              setStatus({ type: 'success', message: 'Syllabus uploaded successfully.' });
              setTitle('');
              setFile(null);
              event.target.reset();
            } catch (error) {
              setStatus({ type: 'error', message: error.message });
            }
          }}
          className="space-y-5"
        >
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Syllabus title</label>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="e.g. Data Structures & Algorithms"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">PDF file</label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
              className="w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-indigo-700"
            />
          </div>

          {status && (
            <div className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${status.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
              {status.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              {status.message}
            </div>
          )}

          <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            <FileUp className="w-4 h-4" />
            Upload syllabus
          </button>
        </form>
      </div>
    </div>
  );
}
