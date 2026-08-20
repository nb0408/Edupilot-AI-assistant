import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import Layout from './components/Layout.jsx'
import HealthPage from './pages/HealthPage.jsx'
import Signup from './pages/Signup.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Curriculum from './pages/Curriculum.jsx'
import LessonPlanner from './pages/LessonPlanner.jsx'
import QuizGenerator from './pages/QuizGenerator.jsx'
import Simplifier from './pages/Simplifier.jsx'
import ActivityGenerator from './pages/ActivityGenerator.jsx'
import History from './pages/History.jsx'
import MindMap from './pages/MindMap.jsx'
import Flashcards from './pages/Flashcards.jsx'
import KnowledgeGraph from './pages/KnowledgeGraph.jsx'

function Protected({ children }) {
  const { token } = useAuth()
  if (!token) return <Navigate to="/login" replace />
  return <Layout>{children}</Layout>
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<HealthPage />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <Protected>
                <Dashboard />
              </Protected>
            }
          />
          <Route
            path="/curriculum"
            element={
              <Protected>
                <Curriculum />
              </Protected>
            }
          />
          <Route
            path="/lesson-planner"
            element={
              <Protected>
                <LessonPlanner />
              </Protected>
            }
          />
          <Route
            path="/quiz-generator"
            element={
              <Protected>
                <QuizGenerator />
              </Protected>
            }
          />
          <Route
            path="/simplifier"
            element={
              <Protected>
                <Simplifier />
              </Protected>
            }
          />
          <Route
            path="/activity-generator"
            element={
              <Protected>
                <ActivityGenerator />
              </Protected>
            }
          />
          <Route
            path="/history"
            element={
              <Protected>
                <History />
              </Protected>
            }
          />
          <Route
            path="/mindmap"
            element={
              <Protected>
                <MindMap />
              </Protected>
            }
          />
          <Route
            path="/flashcards"
            element={
              <Protected>
                <Flashcards />
              </Protected>
            }
          />
          <Route
            path="/knowledge-graph"
            element={
              <Protected>
                <KnowledgeGraph />
              </Protected>
            }
          />
        </Routes>
      </Router>
    </AuthProvider>
  )
}
