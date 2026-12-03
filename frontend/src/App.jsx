import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import StudentDashboard from './pages/StudentDashboard';
import FacultyDashboard from './pages/FacultyDashboard';
import SyllabusUpload from './pages/SyllabusUpload';
import LearningStudio from './pages/LearningStudio';
import Assessment from './pages/Assessment';
import VoiceLearningAgent from './pages/VoiceLearningAgent';
import CognitiveReplay from './pages/CognitiveReplay';
import SkillPassport from './pages/SkillPassport';
import Welcome from './pages/Welcome';

function AppShell() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<AppShell />}>
          <Route path="/" element={<StudentDashboard />} />
          <Route path="/faculty" element={<FacultyDashboard />} />
          <Route path="/syllabus" element={<SyllabusUpload />} />
          <Route path="/studio" element={<LearningStudio />} />
          <Route path="/assessment" element={<Assessment />} />
          <Route path="/voice" element={<VoiceLearningAgent />} />
          <Route path="/replay" element={<CognitiveReplay />} />
          <Route path="/passport" element={<SkillPassport />} />
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/login" element={<Login />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}