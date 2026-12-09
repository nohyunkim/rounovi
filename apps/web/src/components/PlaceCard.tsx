import { Link } from 'react-router'
import type { Place } from '../lib/api'
import { FavoriteButton } from './FavoriteButton'
import { TourismPhoto } from './TourismPhoto'

export function PlaceCard({ place }: { place: Place }) {
  return <article className="destination-card-item">
    <Link className="destination-card" to={`/places/${place.content_id}`}>
      <div className="destination-image-wrap"><TourismPhoto image={place.image} alt={place.name} /></div>
      <h3>{place.name}</h3>
      <p>{place.category_name || place.address || '관광 정보'}</p>
      {place.image && <small className="image-credit">{place.image.credit} · {place.image.license_type}</small>}
    </Link>
    <FavoriteButton place={place} className="card-favorite-button" />
  </article>
}
