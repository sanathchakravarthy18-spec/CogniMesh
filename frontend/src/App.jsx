import { BrowserRouter, Routes, Route, Outlet, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import StudentDashboard from './pages/StudentDashboard';
import FacultyDashboard from './pages/FacultyDashboard';
import FacultyGradebook from './pages/FacultyGradebook';
import SyllabusUpload from './pages/SyllabusUpload';
import LearningStudio from './pages/LearningStudio';
import Assessment from './pages/Assessment';
import VoiceLearningAgent from './pages/VoiceLearningAgent';
import AIViva from './pages/AIViva';
import CognitiveReplay from './pages/CognitiveReplay';
import SkillPassport from './pages/SkillPassport';
import Welcome from './pages/Welcome';

function AppShell() {
  const role = localStorage.getItem('cognimesh_user_role');
  if (!['student', 'faculty'].includes(role)) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar role={role} />
      <div className="flex flex-1">
        <Sidebar role={role} />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function RequireRole({ roles, children }) {
  const role = localStorage.getItem('cognimesh_user_role');
  if (!['student', 'faculty'].includes(role)) return <Navigate to="/login" replace />;
  if (!roles.includes(role)) {
    return <Navigate to={role === 'faculty' ? '/faculty' : '/'} replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route element={<AppShell />}>
          <Route path="/" element={<RequireRole roles={['student']}><StudentDashboard /></RequireRole>} />
          <Route path="/faculty" element={<RequireRole roles={['faculty']}><FacultyDashboard /></RequireRole>} />
          <Route path="/faculty/gradebook" element={<RequireRole roles={['faculty']}><FacultyGradebook /></RequireRole>} />
          <Route path="/syllabus" element={<RequireRole roles={['faculty']}><SyllabusUpload /></RequireRole>} />
          <Route path="/studio" element={<RequireRole roles={['student', 'faculty']}><LearningStudio /></RequireRole>} />
          <Route path="/assessment" element={<RequireRole roles={['student']}><Assessment /></RequireRole>} />
          <Route path="/voice" element={<RequireRole roles={['student']}><VoiceLearningAgent /></RequireRole>} />
          <Route path="/viva" element={<RequireRole roles={['student']}><AIViva /></RequireRole>} />
          <Route path="/replay" element={<RequireRole roles={['student']}><CognitiveReplay /></RequireRole>} />
          <Route path="/passport" element={<RequireRole roles={['student']}><SkillPassport /></RequireRole>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}