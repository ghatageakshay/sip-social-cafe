import { useState } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import { resolveImageUrl } from '../../api/client'
import { applyFoodImageFallback } from '../../utils/foodImageFallback'
import { formatINR } from '../../utils/format'

export default function ItemCustomizeModal({ item, onClose, onAdd }) {
  const groups = item.customization_options || []
  const [selected, setSelected] = useState(() => {
    const init = {}
    for (const group of groups) {
      if (group.type === 'single' && group.choices?.length) {
        init[group.name] = group.choices[0].label
      } else {
        init[group.name] = []
      }
    }
    return init
  })
  const [quantity, setQuantity] = useState(1)
  const [notes, setNotes] = useState('')

  const toggleChoice = (group, label) => {
    setSelected((prev) => {
      if (group.type === 'single') {
        return { ...prev, [group.name]: label }
      }
      const list = Array.isArray(prev[group.name]) ? prev[group.name] : []
      return {
        ...prev,
        [group.name]: list.includes(label) ? list.filter((x) => x !== label) : [...list, label],
      }
    })
  }

  const extraPrice = groups.reduce((sum, group) => {
    const sel = selected[group.name]
    const list = Array.isArray(sel) ? sel : sel ? [sel] : []
    return (
      sum +
      (group.choices || []).reduce((gSum, choice) => (list.includes(choice.label) ? gSum + Number(choice.price_delta || 0) : gSum), 0)
    )
  }, 0)

  const unitPrice = Number(item.price) + extraPrice

  const handleConfirm = () => {
    onAdd({
      menu_item_id: item.id,
      name: item.name,
      image_url: item.image_url,
      unit_price: unitPrice,
      base_price: Number(item.price),
      quantity,
      customization: Object.keys(selected).length ? selected : null,
      special_instructions: notes.trim() || null,
    })
    onClose()
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-wide customize-modal">
        <button type="button" className="icon-button modal-close" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
        <div className="customize-hero">
          <img loading="lazy" decoding="async" src={resolveImageUrl(item.image_url)} alt={item.name} onError={(event) => applyFoodImageFallback(event, item.name, item.category_name)} />
          <div>
            <span className="eyebrow-sm">{item.category_name}</span>
            <h3>{item.name}</h3>
            <p>{item.description}</p>
            <strong>{formatINR(item.price)} base</strong>
          </div>
        </div>

        <div className="customize-body">
          {groups.map((group) => (
            <div key={group.name} className="cust-group">
              <div className="cust-group-head">
                <strong>{group.name}</strong>
                <span>{group.type === 'single' ? 'Choose 1' : 'Optional extras'}</span>
              </div>
              <div className="cust-options">
                {(group.choices || []).map((choice) => {
                  const sel = selected[group.name]
                  const active = Array.isArray(sel) ? sel.includes(choice.label) : sel === choice.label
                  return (
                    <button
                      type="button"
                      key={choice.label}
                      className={`cust-chip ${active ? 'active' : ''}`}
                      onClick={() => toggleChoice(group, choice.label)}
                    >
                      <span>{choice.label}</span>
                      {Number(choice.price_delta) > 0 && <em>+{formatINR(choice.price_delta)}</em>}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}

          <div className="cust-group">
            <label className="field-label" htmlFor="item-notes">
              Item note (optional)
            </label>
            <input
              id="item-notes"
              className="text-input"
              placeholder="e.g., Extra hot, no sugar, serve with lime"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="customize-footer">
          <div className="qty-stepper">
            <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">
              <Minus size={14} />
            </button>
            <b>{quantity}</b>
            <button type="button" onClick={() => setQuantity((q) => Math.min(20, q + 1))} aria-label="Increase quantity">
              <Plus size={14} />
            </button>
          </div>
          <button type="button" className="btn btn-primary btn-grow" onClick={handleConfirm}>
            Add to cart · {formatINR(unitPrice * quantity)}
          </button>
        </div>
      </div>
    </div>
  )
}
