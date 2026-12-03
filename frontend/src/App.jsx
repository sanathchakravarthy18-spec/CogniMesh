import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import StudentDashboard from './pages/StudentDashboard';
import FacultyDashboard from './pages/FacultyDashboard';
import SyllabusUpload from './pages/SyllabusUpload';
import LearningStudio from './pages/LearningStudio';
import Assessment from './pages/Assessment';
import VoiceLearningAgent from './pages/VoiceLearningAgent';
import CognitiveReplay from './pages/CognitiveReplay';
import SkillPassport from './pages/SkillPassport';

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
              <Route path="/studio" element={<LearningStudio />} />
              <Route path="/assessment" element={<Assessment />} />
              <Route path="/voice" element={<VoiceLearningAgent />} />
              <Route path="/replay" element={<CognitiveReplay />} />
              <Route path="/passport" element={<SkillPassport />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}