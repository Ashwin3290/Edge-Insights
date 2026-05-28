import { routes } from '../utils/constants'
import { Route, Routes, Navigate } from 'react-router-dom'
import Layout from './LAYOUT'

export default function NavRoutes() {
  return (
    <Routes>
      <Route path='/' element={<Navigate to={routes.USER_AGENTS} replace />} />
      <Route path={routes.USER_CHAT} element={<Layout />} />
      <Route path={routes.USER_AGENTS} element={<Layout />} />
      <Route path='*' element={<Navigate to={routes.USER_AGENTS} replace />} />
    </Routes>
  )
}
