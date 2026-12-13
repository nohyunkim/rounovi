import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export function PlaceLocationMap({ latitude, longitude, name }: { latitude: number; longitude: number; name: string }) {
  const node = useRef<HTMLDivElement>(null)
  const [tileFailed, setTileFailed] = useState(false)

  useEffect(() => {
    if (!node.current) return
    const map = L.map(node.current, { scrollWheelZoom: false }).setView([latitude, longitude], 13)
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
      referrerPolicy: 'origin',
    })
    let failedTiles = 0
    tiles.on('tileerror', () => { failedTiles += 1; if (failedTiles >= 3) setTileFailed(true) }).addTo(map)
    L.circleMarker([latitude, longitude], { radius: 9, color: '#fff', weight: 3, fillColor: '#24546a', fillOpacity: 1 })
      .bindTooltip(name).addTo(map)
    const timer = window.setTimeout(() => map.invalidateSize(), 0)
    return () => { window.clearTimeout(timer); map.remove() }
  }, [latitude, longitude, name])

  return <div className="place-map-shell"><div className="place-location-map" ref={node} role="group" aria-label={`${name} 위치 지도`} />{tileFailed && <div className="place-map-fallback"><strong>지도를 표시할 수 없습니다.</strong><p>주소를 확인하거나 지도에서 위치를 열어보세요.</p><a className="ui-text-link" href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=13/${latitude}/${longitude}`} target="_blank" rel="noreferrer">지도에서 열기 <span aria-hidden="true">↗</span></a></div>}</div>
}
