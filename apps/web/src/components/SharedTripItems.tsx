import type { PublicTripItem } from '../lib/trips'
import { categoryLabel } from '../lib/categoryLabels'

interface SharedTripItemsProps {
  items: PublicTripItem[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function SharedTripItems({ items, selectedId, onSelect }: SharedTripItemsProps) {
  return <ol className="trip-item-list">{items.map((item, index) => <li key={item.id} className={`${selectedId === item.id ? 'selected ' : ''}shared-trip-item`}>
    <button className="trip-item-main" onClick={() => onSelect(item.id)}><b>{index + 1}</b><span><strong>{item.name}</strong><small>{categoryLabel(item.category)}{item.address ? ` · ${item.address}` : ''}</small></span></button>
    {item.image_url && <figure className="shared-place-image"><img src={item.image_url} alt={item.name} loading="lazy" referrerPolicy="no-referrer" />{item.image_credit && <figcaption>{item.image_credit}</figcaption>}</figure>}
    {item.description && <p className="shared-place-description">{item.description}</p>}
  </li>)}</ol>
}
