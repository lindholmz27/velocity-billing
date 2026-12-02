import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import WorkOrders from './pages/WorkOrders'
import WorkOrderDetail from './pages/WorkOrderDetail'
import ShelfView from './pages/ShelfView'
import Import from './pages/Import'
import Settings from './pages/Settings'
import CrystalBall from './pages/CrystalBall'

function PrivateRoute({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
            <Route index element={<Navigate to="/workorders" replace />} />
            <Route path="dashboard" element={<Navigate to="/workorders" replace />} />
            <Route path="workorders" element={<WorkOrders />} />
            <Route path="workorders/new" element={<WorkOrderDetail isNew />} />
            <Route path="workorders/:id" element={<WorkOrderDetail />} />
            <Route path="shelf" element={<ShelfView />} />
            <Route path="import" element={<Import />} />
            <Route path="settings" element={<Settings />} />
            <Route path="crystalball" element={<CrystalBall />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
