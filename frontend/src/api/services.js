import { api } from './client'

export const authApi = {
  login: (email, password) => api.post('/api/auth/login', { email, password }).then((r) => r.data),
  me: () => api.get('/api/auth/me').then((r) => r.data),
}

export const customerApi = {
  getBillSettings: () => api.get('/api/customer/bill-settings').then((r) => r.data),
  getCategories: () => api.get('/api/customer/menu/categories').then((r) => r.data),
  getMenu: (params = {}) => api.get('/api/customer/menu', { params }).then((r) => r.data),
  getTable: (qrId) => api.get(`/api/customer/tables/${encodeURIComponent(qrId)}`).then((r) => r.data),
  requestTableActivation: (qrId) =>
    api.post(`/api/customer/tables/${encodeURIComponent(qrId)}/request-activation`).then((r) => r.data),
  getTableOrders: (qrId) => api.get(`/api/customer/tables/${encodeURIComponent(qrId)}/orders`).then((r) => r.data),
  placeOrder: (payload) => api.post('/api/customer/orders', payload).then((r) => r.data),
  getOrder: (orderId, qrId) =>
    api.get(`/api/customer/orders/${orderId}`, { params: { qr_identifier: qrId } }).then((r) => r.data),
  requestBill: (orderId, qrId) =>
    api.post(`/api/customer/orders/${orderId}/request-bill`, null, { params: { qr_identifier: qrId } }).then((r) => r.data),
  cancelOrder: (orderId, qrId) =>
    api.post(`/api/customer/orders/${orderId}/cancel`, null, { params: { qr_identifier: qrId } }).then((r) => r.data),
}

export const staffApi = {
  getOrders: (params = {}) => api.get('/api/staff/orders', { params }).then((r) => r.data),
  getAssignableStaff: () => api.get('/api/staff/assignable-staff').then((r) => r.data),
  assignOrder: (orderId, staff_id, auto_assign = false) => api.put(`/api/staff/orders/${orderId}/assignment`, { staff_id, auto_assign }).then((r) => r.data),
  getOrder: (orderId) => api.get(`/api/staff/orders/${orderId}`).then((r) => r.data),
  acceptOrder: (orderId) => api.patch(`/api/staff/orders/${orderId}/accept`).then((r) => r.data),
  rejectOrder: (orderId, reason) => api.patch(`/api/staff/orders/${orderId}/reject`, { reason }).then((r) => r.data),
  serveOrder: (orderId) => api.patch(`/api/staff/orders/${orderId}/serve`).then((r) => r.data),
  getTables: () => api.get('/api/staff/tables').then((r) => r.data),
  approveTable: (tableId) => api.patch(`/api/staff/tables/${tableId}/approve`).then((r) => r.data),
  declineTable: (tableId) => api.patch(`/api/staff/tables/${tableId}/decline`).then((r) => r.data),
  resetTable: (tableId) => api.patch(`/api/staff/tables/${tableId}/reset`).then((r) => r.data),
}

export const kitchenApi = {
  getOrders: () => api.get('/api/kitchen/orders').then((r) => r.data),
  startOrder: (orderId) => api.patch(`/api/kitchen/orders/${orderId}/start`).then((r) => r.data),
  markReady: (orderId) => api.patch(`/api/kitchen/orders/${orderId}/ready`).then((r) => r.data),
}

export const billingApi = {
  listBills: (params = {}) => api.get('/api/billing/bills', { params }).then((r) => r.data),
  generateBill: (orderId, payload = { discount_amount: 0 }) =>
    api.post(`/api/billing/orders/${orderId}/generate`, payload).then((r) => r.data),
  getOrderBill: (orderId) => api.get(`/api/billing/orders/${orderId}`).then((r) => r.data),
  recordPayment: (billId, payment_method) =>
    api.patch(`/api/billing/${billId}/payment`, { payment_method }).then((r) => r.data),
}

export const adminApi = {
  getDashboard: () => api.get('/api/admin/dashboard').then((r) => r.data),
  getAnalytics: (days = 30) => api.get('/api/admin/analytics', { params: { days } }).then((r) => r.data),
  listCategories: () => api.get('/api/admin/categories').then((r) => r.data),
  createCategory: (payload) => api.post('/api/admin/categories', payload).then((r) => r.data),
  listMenu: () => api.get('/api/admin/menu').then((r) => r.data),
  createMenuItem: (payload) => api.post('/api/admin/menu', payload).then((r) => r.data),
  updateMenuItem: (id, payload) => api.put(`/api/admin/menu/${id}`, payload).then((r) => r.data),
  deleteMenuItem: (id) => api.delete(`/api/admin/menu/${id}`),
  uploadMenuImage: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post('/api/admin/menu/upload-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data)
  },
  listTables: () => api.get('/api/admin/tables').then((r) => r.data),
  createTable: (payload) => api.post('/api/admin/tables', payload).then((r) => r.data),
  updateTable: (id, payload) => api.put(`/api/admin/tables/${id}`, payload).then((r) => r.data),
  generateQr: (id, regenerate = false) =>
    api.post(`/api/admin/tables/${id}/generate-qr`, null, { params: { regenerate } }).then((r) => r.data),
  listStaff: () => api.get('/api/admin/staff').then((r) => r.data),
  createStaff: (payload) => api.post('/api/admin/staff', payload).then((r) => r.data),
  updateStaff: (id, payload) => api.put(`/api/admin/staff/${id}`, payload).then((r) => r.data),
  listOrders: (params = {}) => api.get('/api/admin/orders', { params }).then((r) => r.data),
  listBills: (params = {}) => api.get('/api/admin/bills', { params }).then((r) => r.data),
  getBillSettings: () => api.get('/api/admin/bill-settings').then((r) => r.data),
  updateBillSettings: (payload) => api.put('/api/admin/bill-settings', payload).then((r) => r.data),
}
