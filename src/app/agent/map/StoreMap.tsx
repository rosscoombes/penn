'use client'

import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

interface Pin {
  id: string
  name: string
  storeFront: string | null
  lat: number
  lng: number
}

export default function StoreMap({ pins }: { pins: Pin[] }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)

    // Custom marker icon (Leaflet's default icon breaks with bundlers)
    const icon = L.divIcon({
      className: 'penn-marker',
      html: `<div style="
        width: 12px;
        height: 12px;
        background: var(--penn-accent, #6366f1);
        border: 2px solid white;
        border-radius: 50%;
        box-shadow: 0 1px 4px rgba(0,0,0,0.4);
      "></div>`,
      iconSize: [12, 12],
      iconAnchor: [6, 6],
      popupAnchor: [0, -8],
    })

    for (const pin of pins) {
      const marker = L.marker([pin.lat, pin.lng], { icon })
      marker.bindPopup(
        `<div style="font-family: system-ui; font-size: 13px; line-height: 1.4;">
          <strong>${pin.name}</strong>
          ${pin.storeFront ? `<br/><span style="color: #888;">${pin.storeFront}</span>` : ''}
        </div>`,
        { closeButton: false, maxWidth: 220 }
      )
      marker.addTo(map)
    }

    // Fit bounds to show all pins
    if (pins.length > 0) {
      const bounds = L.latLngBounds(pins.map((p) => [p.lat, p.lng]))
      map.fitBounds(bounds, { padding: [40, 40] })
    } else {
      // Default to UK center
      map.setView([54.5, -2], 6)
    }

    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [pins])

  return <div ref={containerRef} className="w-full h-full" />
}
