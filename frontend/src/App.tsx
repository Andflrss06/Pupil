import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import NewSession from './pages/NewSession'
import Chat from './pages/Chat'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/new" element={<NewSession />} />
      <Route path="/chat" element={<Chat />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
