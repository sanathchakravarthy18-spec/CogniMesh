import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import StudentDashboard from './pages/StudentDashboard';
import FacultyDashboard from './pages/FacultyDashboard';
import SyllabusUpload from './pages/SyllabusUpload';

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
          <main className="flex-1 bg-slate-50/70">
            <Routes>
              <Route path="/" element={<StudentDashboard />} />
              <Route path="/faculty" element={<FacultyDashboard />} />
              <Route path="/syllabus" element={<SyllabusUpload />} />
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