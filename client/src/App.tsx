// Core
import { Navigate, Route, Routes } from 'react-router'

// User interface
import { PlayerPage } from './pages/PlayerPage'
import { TvPage } from './pages/TvPage'

export function App() {
  return <Routes>
    <Route path='/' element={<PlayerPage />} />
    <Route path='/tv' element={<TvPage />} />
    <Route path='*' element={<Navigate to='/' replace />} />
  </Routes>
}
