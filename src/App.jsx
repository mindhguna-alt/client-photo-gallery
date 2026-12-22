import { Navigate, Route, Routes } from 'react-router-dom'
import Admin from './pages/Admin'
import Gallery from './pages/Gallery'
import Settings from './pages/Settings'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Admin />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/live/:uid" element={<Gallery mode="live" />} />
      <Route path="/live" element={<Gallery mode="live" />} />
      <Route path="/gallery/:id" element={<Gallery mode="project" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
