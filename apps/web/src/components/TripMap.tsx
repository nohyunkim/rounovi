import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { TripItem } from '../lib/trips'

export function TripMap({ items, selectedId, onSelect }: { items: TripItem[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const node = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const [tileFailed, setTileFailed] = useState(false)
  useEffect(() => {
    if (!node.current || map.current) return
    const instance = L.map(node.current, { scrollWheelZoom: false }).setView([36.3, 127.8], 7)
    let failedTiles = 0
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
      referrerPolicy: 'origin',
    }).on('tileerror', () => { failedTiles += 1; if (failedTiles >= 3) setTileFailed(true) }).addTo(instance)
    map.current = instance
    layer.current = L.layerGroup().addTo(instance)
    return () => { instance.remove(); map.current = null; layer.current = null }
  }, [])
  useEffect(() => {
    const instance = map.current
    const markers = layer.current
    if (!instance || !markers) return
    markers.clearLayers()
    const coordinates: L.LatLngTuple[] = []
    items.forEach((item, index) => {
      if (item.latitude === null || item.longitude === null) return
      const location: L.LatLngTuple = [item.latitude, item.longitude]
      coordinates.push(location)
      const icon = L.divIcon({ className: `trip-map-pin ${selectedId === item.id ? 'selected' : ''}`, html: `<span>${index + 1}</span>`, iconSize: [32, 32], iconAnchor: [16, 16] })
      L.marker(location, { icon, title: item.name }).on('click', () => onSelect(item.id)).addTo(markers)
    })
    if (selectedId) {
      const item = items.find(candidate => candidate.id === selectedId)
      if (item?.latitude != null && item.longitude != null) instance.panTo([item.latitude, item.longitude])
    } else if (coordinates.length === 1) instance.setView(coordinates[0], 12)
    else if (coordinates.length > 1) instance.fitBounds(coordinates, { padding: [28, 28], maxZoom: 13 })
    setTimeout(() => instance.invalidateSize(), 0)
  }, [items, selectedId, onSelect])
  return <div className="trip-map-wrap"><div ref={node} className="trip-map" aria-label="선택 날짜의 여행지 지도" />{tileFailed ? <div className="trip-map-fallback" role="status"><strong>지도를 표시할 수 없습니다.</strong><span>장소 목록에서 이름과 주소를 확인할 수 있습니다.</span></div> : !items.some(item => item.latitude != null && item.longitude != null) && <p className="trip-map-empty">위치 정보가 있는 장소를 추가하면 지도에 표시됩니다.</p>}</div>
}
