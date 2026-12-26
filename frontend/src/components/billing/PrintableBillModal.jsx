import { useEffect, useState } from 'react'
import { Printer, X } from 'lucide-react'
import { customerApi } from '../../api/services'
import { formatCustomization, formatDateTime, formatINR } from '../../utils/format'

export const DEFAULT_BILL_SETTINGS = {
  cafe_name: 'SIP & SOCIAL',
  receipt_title: 'SALES RECEIPT',
  gstin: '',
  tax_label: 'GST',
  footer_line_1: 'Thank you for dining with us.',
  footer_line_2: 'SIP | SOCIALIZE | SAVOUR',
  show_bill_number: false,
  show_gstin: false,
  show_payment_method: true,
}

export function ReceiptBody({ bill, settings = DEFAULT_BILL_SETTINGS }) {
  const cfg = { ...DEFAULT_BILL_SETTINGS, ...settings }
  const isPaid = String(bill.payment_status).toUpperCase() === 'PAID'
  const tableLabel = String(bill.table_number || '').replace(/^Table\s*/i, '').trim() || bill.table_number

  return (
    <div className="printable-receipt thermal-receipt">
      <div className="receipt-header">
        <h2>{cfg.cafe_name || 'SIP & SOCIAL'}</h2>
        {cfg.receipt_title && <p className="receipt-subtitle">{cfg.receipt_title}</p>}
        {cfg.show_gstin && cfg.gstin && <small>GSTIN: {cfg.gstin}</small>}
      </div>

      <div className="receipt-rule-solid" />

      <div className="receipt-meta-rows">
        {cfg.show_bill_number && bill.bill_number && (
          <div><span>Bill No.</span><strong>{bill.bill_number}</strong></div>
        )}
        <div><span>Order</span><strong>{bill.order_number}</strong></div>
        <div><span>Date</span><strong>{formatDateTime(bill.paid_at || bill.generated_at)}</strong></div>
        <div><span>Table</span><strong>{tableLabel}</strong></div>
      </div>

      <table className="receipt-table">
        <thead>
          <tr>
            <th>ITEM</th>
            <th className="num">QTY</th>
            <th className="num">RATE</th>
            <th className="num">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          {(bill.items || []).map((item) => (
            <tr key={item.id}>
              <td>
                <div>{item.item_name}</div>
                {item.customization && <small className="muted-sm">{formatCustomization(item.customization)}</small>}
              </td>
              <td className="num">{item.quantity}</td>
              <td className="num">{formatINR(item.unit_price)}</td>
              <td className="num">{formatINR(item.total_price)}</td>
            </tr>
          ))}
          {!(bill.items || []).length && (
            <tr>
              <td colSpan={4} className="receipt-empty">No item details are attached to this bill.</td>
            </tr>
          )}
        </tbody>
      </table>

      <div className="receipt-totals">
        <div><span>Subtotal</span><strong>{formatINR(bill.subtotal)}</strong></div>
        {Number(bill.discount_amount) > 0 && (
          <div><span>Discount</span><strong>-{formatINR(bill.discount_amount)}</strong></div>
        )}
        <div><span>{cfg.tax_label || 'GST'}</span><strong>{formatINR(bill.tax_amount)}</strong></div>
        <div className="receipt-rule-solid" />
        <div className="receipt-grand">
          <span>{isPaid ? 'Total paid' : 'Total due'}</span>
          <strong>{formatINR(bill.total_amount)}</strong>
        </div>
        <div className="receipt-rule-solid" />
      </div>

      {cfg.show_payment_method && (
        <div className="receipt-payment-row">
          <span>Payment</span>
          <strong>{bill.payment_method || bill.payment_status}</strong>
        </div>
      )}

      <div className="receipt-rule-dashed" />

      <div className="receipt-footer">
        {cfg.footer_line_1 && <p>{cfg.footer_line_1}</p>}
        {cfg.footer_line_2 && <p>{cfg.footer_line_2}</p>}
      </div>
    </div>
  )
}

export default function PrintableBillModal({ bill, onClose }) {
  const [settings, setSettings] = useState(DEFAULT_BILL_SETTINGS)

  useEffect(() => {
    let active = true
    customerApi.getBillSettings()
      .then((data) => active && data && setSettings(data))
      .catch(() => {})
    return () => { active = false }
  }, [])

  if (!bill) return null

  return (
    <div className="modal-backdrop print-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal invoice-modal">
        <div className="invoice-actions no-print">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={15} /> Print Receipt
          </button>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <ReceiptBody bill={bill} settings={settings} />
      </div>
    </div>
  )
}
