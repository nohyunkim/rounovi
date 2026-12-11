import { useState } from 'react'
import type { TourismImage } from '../lib/api'

export function TourismPhoto({ image, alt, loading = 'lazy' }: { image: TourismImage | null; alt: string; loading?: 'lazy' | 'eager' }) {
  const [failed, setFailed] = useState(false)
  return image && !failed
    ? <img src={image.url} alt={alt} loading={loading} decoding="async" onError={() => setFailed(true)} />
    : <span className="image-empty"><span>사진이 제공되지 않았습니다.</span><small>장소 정보는 아래에서 확인할 수 있습니다.</small></span>
}
