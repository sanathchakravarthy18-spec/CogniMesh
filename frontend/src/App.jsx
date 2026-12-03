import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';

function Placeholder({ title }) {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold text-slate-800">{title}</h1>
      <p className="mt-2 text-slate-600">Module ready for implementation.</p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-white">
        <Navbar />
        <div className="flex flex-1">
          <Sidebar />
          <main className="flex-1 bg-slate-50/50">
            <Routes>
              <Route path="/" element={<Placeholder title="Student Dashboard" />} />
              <Route path="/faculty" element={<Placeholder title="Faculty Dashboard" />} />
              <Route path="/syllabus" element={<Placeholder title="Syllabus Upload" />} />
              <Route path="/studio" element={<Placeholder title="Learning Studio & Concept Graph" />} />
              <Route path="/assessment" element={<Placeholder title="Assessment" />} />
              <Route path="/voice" element={<Placeholder title="Voice Learning Agent" />} />
              <Route path="/replay" element={<Placeholder title="Cognitive Replay" />} />
              <Route path="/passport" element={<Placeholder title="Skill Passport" />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}