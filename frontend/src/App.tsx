import { Navigate, Route, Routes } from 'react-router-dom'
import RouteEffects from './components/RouteEffects'
import Home from './pages/Home'
import NewSession from './pages/NewSession'
import Chat from './pages/Chat'
import Result from './pages/Result'

export default function App() {
  return (
    <>
      <RouteEffects />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/new" element={<NewSession />} />
        <Route path="/chat/:sessionId" element={<Chat />} />
        <Route path="/result/:sessionId" element={<Result />} />
        <Route path="/chat" element={<Navigate to="/new" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
