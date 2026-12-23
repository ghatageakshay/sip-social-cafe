import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import StaffLayout from './components/layout/StaffLayout'
import Home from './pages/Home'
import About from './pages/About'
import StaffDashboard from './pages/staff/StaffDashboard'
import TableManagement from './pages/staff/TableManagement'
import OrderManagement from './pages/staff/OrderManagement'
import Billing from './pages/staff/Billing'
import CustomerMenu from './pages/customer/CustomerMenu'
import OrderTracking from './pages/customer/OrderTracking'
import CustomerBill from './pages/customer/CustomerBill'
import KitchenDashboard from './pages/kitchen/KitchenDashboard'
import Login from './pages/Login'
import AdminDashboard from './pages/admin/AdminDashboard'
import ProtectedRoute from './components/common/ProtectedRoute'
import { ToastProvider } from './context/ToastContext'

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/login" element={<Login />} />
            <Route path="/staff" element={<ProtectedRoute allowedRoles={['STAFF', 'ADMIN']}><StaffLayout /></ProtectedRoute>}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<StaffDashboard />} />
              <Route path="tables" element={<TableManagement />} />
              <Route path="orders" element={<OrderManagement />} />
              <Route path="billing" element={<Billing />} />
            </Route>
            <Route path="/kitchen/dashboard" element={<ProtectedRoute allowedRoles={['KITCHEN', 'ADMIN']}><KitchenDashboard /></ProtectedRoute>} />
            <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDashboard /></ProtectedRoute>} />
            <Route path="/menu/:tableId" element={<CustomerMenu />} />
            <Route path="/order/:orderId" element={<OrderTracking />} />
            <Route path="/bill/:tableId" element={<CustomerBill />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
