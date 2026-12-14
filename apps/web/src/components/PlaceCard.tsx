import { Link } from 'react-router'
import type { Place } from '../lib/api'
import { FavoriteButton } from './FavoriteButton'
import { TourismPhoto } from './TourismPhoto'

export function PlaceCard({ place }: { place: Place }) {
  return <article className={`destination-card-item${place.image ? '' : ' is-text-only'}`}>
    <Link className="destination-card" to={`/places/${place.content_id}`}>
      {place.image ? <><div className="destination-image-wrap"><TourismPhoto image={place.image} alt={place.name} /></div>
        <h3>{place.name}</h3><p className="destination-location"><span>{place.address || '지역 정보 없음'}</span><span>{place.category_name || '관광 정보'}</span></p>
        <small className="image-credit">{place.image.credit} · {place.image.license_type}</small></>
        : <div className="destination-no-photo"><small>{place.category_name || '관광 정보'}</small><h3>{place.name}</h3><p>{place.address || '주소 정보가 제공되지 않았습니다.'}</p></div>}
    </Link>
    <FavoriteButton place={place} className="card-favorite-button" />
  </article>
}
