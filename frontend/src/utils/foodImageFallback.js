export function foodImageFallback(name, category = 'Cafe selection') {
  const safeName = String(name || 'Cafe selection').replace(/[&<>"']/g, '').slice(0, 28)
  const safeCategory = String(category || 'Cafe selection').replace(/[&<>"']/g, '').slice(0, 28)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500"><rect width="800" height="500" fill="#202020"/><circle cx="400" cy="220" r="142" fill="#292929" stroke="#D9B65D" stroke-width="5"/><circle cx="400" cy="220" r="119" fill="#35332e" stroke="#51472e" stroke-width="2"/><path d="M320 230c38-60 117-74 166-24 27 28 22 67-6 94-47 44-128 22-160-70" fill="none" stroke="#D9B65D" stroke-width="10" stroke-linecap="round"/><circle cx="354" cy="197" r="10" fill="#F5D982"/><circle cx="452" cy="245" r="8" fill="#B99548"/><text x="400" y="420" text-anchor="middle" font-family="Arial,sans-serif" font-size="17" letter-spacing="3" fill="#D9B65D">${safeCategory.toUpperCase()}</text><text x="400" y="458" text-anchor="middle" font-family="Georgia,serif" font-size="25" fill="#F8F5EE">${safeName}</text></svg>`
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

export function applyFoodImageFallback(event, name, category) {
  const image = event.currentTarget
  if (image.dataset.fallback) return
  image.dataset.fallback = 'true'
  image.src = foodImageFallback(name, category)
}
