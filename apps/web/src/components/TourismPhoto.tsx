import { useState } from 'react'
import type { TourismImage } from '../lib/api'

export function TourismPhoto({ image, alt }: { image: TourismImage | null; alt: string }) {
  const [failed, setFailed] = useState(false)
  return image && !failed
    ? <img src={image.url} alt={alt} loading="lazy" onError={() => setFailed(true)} />
    : <span className="image-empty">제공된 이미지가 없습니다</span>
}
