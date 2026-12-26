const csvCell = (value) => {
  const str = String(value ?? '')
  return /[",\n]/.test(str) ? `"${str.replaceAll('"', '""')}"` : str
}

const row = (cells) => cells.map(csvCell).join(',')

export function downloadSalesExcel(analytics, days) {
  if (!analytics) return
  const avgBill = analytics.paid_bills ? Number(analytics.total_sales || 0) / analytics.paid_bills : 0
  const lines = [
    row(['SIP & SOCIAL — Sales Report']),
    row(['Reporting Period', `Last ${days} days`]),
    row(['Generated At', new Date().toLocaleString()]),
    '',
    row(['Summary Metric', 'Value']),
    row(['Collected Sales (INR)', Number(analytics.total_sales || 0).toFixed(2)]),
    row(['Total Bills Paid', analytics.paid_bills ?? 0]),
    row(['Average Bill (INR)', avgBill.toFixed(2)]),
    row(['Total Orders', analytics.orders ?? 0]),
    row(['Today Sales (INR)', Number(analytics.today_sales || 0).toFixed(2)]),
    row(['Today Paid Bills', analytics.today_paid_bills ?? 0]),
    row(['Unpaid Bills', analytics.unpaid_bills ?? 0]),
    row(['Unpaid Amount (INR)', Number(analytics.unpaid_amount || 0).toFixed(2)]),
    row(['Tax Collected (INR)', Number(analytics.total_tax || 0).toFixed(2)]),
    row(['Discounts Given (INR)', Number(analytics.total_discount || 0).toFixed(2)]),
    '',
    row(['Payments by Method', 'Bills Count', 'Amount (INR)']),
    ...(analytics.payments_by_method || []).map((item) =>
      row([item.method, item.count, Number(item.amount || 0).toFixed(2)]),
    ),
    '',
    row(['Sales by Category', 'Qty Sold', 'Revenue (INR)']),
    ...(analytics.sales_by_category || []).map((item) =>
      row([item.category, item.quantity, Number(item.revenue || 0).toFixed(2)]),
    ),
    '',
    row(['Top Dishes', 'Qty Sold', 'Revenue (INR)']),
    ...(analytics.top_items || []).map((item) =>
      row([item.name, item.quantity, Number(item.revenue || 0).toFixed(2)]),
    ),
    '',
    row(['Date', 'Orders', 'Paid Bills', 'Paid Sales (INR)']),
    ...(analytics.daily || []).map((day) =>
      row([day.date, day.orders, day.bills ?? 0, Number(day.sales || 0).toFixed(2)]),
    ),
  ]

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `sip-social-sales-report-${days}d-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
