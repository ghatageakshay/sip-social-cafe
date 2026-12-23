import { Printer, X, CheckCircle2 } from 'lucide-react'
import { formatCustomization, formatDateTime, formatINR } from '../../utils/format'

export default function PrintableBillModal({ bill, onClose }) {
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

        <div className="printable-receipt">
          <div className="receipt-header">
            <div className="brand-mark brand-mark-lg">S</div>
            <h2>SIP &amp; SOCIAL</h2>
            <p>SIP | SOCIALIZE | SAVOUR</p>
            <small>GSTIN: 27AABCF1234M1Z5 (Demo Invoice)</small>
          </div>

          <div className="receipt-meta">
            <div><span>Bill No.</span><strong>{bill.bill_number}</strong></div>
            <div><span>Order No.</span><strong>{bill.order_number}</strong></div>
            <div><span>Table</span><strong>{bill.table_number}</strong></div>
            <div><span>Generated</span><strong>{formatDateTime(bill.generated_at)}</strong></div>
          </div>

          <table className="receipt-table">
            <thead>
              <tr>
                <th>Item</th>
                <th className="num">Qty</th>
                <th className="num">Rate</th>
                <th className="num">Amount</th>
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
            <div><span>GST (5%)</span><strong>{formatINR(bill.tax_amount)}</strong></div>
            <div className="receipt-grand"><span>Grand Total</span><strong>{formatINR(bill.total_amount)}</strong></div>
          </div>

          <div className="receipt-status">
            <span className={`badge badge-${String(bill.payment_status).toLowerCase()}`}>
              {bill.payment_status === 'PAID' && <CheckCircle2 size={12} />} {bill.payment_status}
              {bill.payment_method ? ` · ${bill.payment_method}` : ''}
            </span>
            {bill.paid_at && <small>Paid at {formatDateTime(bill.paid_at)}</small>}
          </div>

          <p className="receipt-footer">Thank you for spending time at SIP &amp; SOCIAL. Come back soon.</p>
        </div>
      </div>
    </div>
  )
}
