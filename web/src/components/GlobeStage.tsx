import { useEffect, useRef, type ReactNode } from 'react'
import './GlobeStage.css'

// Same look as the GeoBeats app map (backend /api/mapbox.html): Mapbox dark-v11 globe
// recoloured to the neon-purple palette, land and water only, with the space fog.
const PALETTE = {
  bg: '#05010f',
  land: '#1a0a2e',
  landAccent: '#231038',
  park: '#0c1f12',
  water: '#02060f',
}

// strip stray whitespace / BOM that can sneak into a CI secret
const TOKEN = ((import.meta.env.VITE_MAPBOX_TOKEN as string | undefined) ?? '').replace(/[^\x21-\x7e]/g, '') || undefined

type Pin = { name: string; lng: number; lat: number; hue: number; song: string; artist: string }
const PINS: Pin[] = [
  { name: 'A', lng: -0.12, lat: 51.5, hue: 290, song: 'Midnight City', artist: 'M83' },
  { name: 'M', lng: 13.4, lat: 52.52, hue: 330, song: 'Sunset Lover', artist: 'Petit Biscuit' },
  { name: 'L', lng: 2.35, lat: 48.85, hue: 200, song: 'Genesis', artist: 'Grimes' },
  { name: 'S', lng: 18.07, lat: 59.33, hue: 270, song: 'Dancing On My Own', artist: 'Robyn' },
  { name: 'J', lng: -3.7, lat: 40.42, hue: 310, song: 'Blinding Lights', artist: 'The Weeknd' },
  { name: 'K', lng: 12.5, lat: 41.9, hue: 180, song: 'Redbone', artist: 'Childish Gambino' },
  { name: 'N', lng: 4.9, lat: 52.37, hue: 340, song: 'Electric Feel', artist: 'MGMT' },
]

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export default function GlobeStage({ hero }: { hero: ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null)
  const mapEl = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLDivElement>(null)
  const uiRef = useRef<HTMLDivElement>(null)
  const hintRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!TOKEN || !mapEl.current) return
    let raf = 0
    let disposed = false
    let map: import('mapbox-gl').Map | null = null
    const markers: import('mapbox-gl').Marker[] = []
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    ;(async () => {
      const [{ default: mapboxgl }] = await Promise.all([import('mapbox-gl'), import('mapbox-gl/dist/mapbox-gl.css')])
      if (disposed || !mapEl.current) return
      mapboxgl.accessToken = TOKEN
      const m = new mapboxgl.Map({
        container: mapEl.current,
        style: 'mapbox://styles/mapbox/dark-v11',
        center: [20, 20],
        zoom: 1.5,
        projection: 'globe',
        attributionControl: false,
        antialias: true,
        renderWorldCopies: false,
        interactive: false,
        fadeDuration: 0,
      })
      map = m

      m.on('style.load', () => {
        m.setFog({
          color: 'rgb(186, 210, 235)',
          'high-color': 'rgb(36, 92, 223)',
          'horizon-blend': 0.05,
          'space-color': 'rgb(8, 4, 18)',
          'star-intensity': 0.85,
        })
        const set = (id: string, prop: string, val: unknown) => {
          try {
            if (m.getLayer(id)) m.setPaintProperty(id, prop as never, val as never)
          } catch {
            /* ignore */
          }
        }
        const layers = m.getStyle()?.layers ?? []
        set('background', 'background-color', PALETTE.bg)
        set('land', 'background-color', PALETTE.land)
        for (const L of layers) {
          const id = L.id
          const type = L.type
          if (id.includes('water') && type === 'fill') set(id, 'fill-color', PALETTE.water)
          if (type === 'fill' && (id.includes('land') || id.includes('landcover'))) {
            if (id.includes('park') || id.includes('grass') || id.includes('wood') || id.includes('crop')) set(id, 'fill-color', PALETTE.park)
            else if (id.includes('sand') || id.includes('rock') || id.includes('snow')) set(id, 'fill-color', PALETTE.landAccent)
            else set(id, 'fill-color', PALETTE.land)
          }
          if (id.includes('park') && type === 'fill') set(id, 'fill-color', PALETTE.park)
          // minimal map like the app: land and water only
          if (type === 'symbol' || type === 'line' || type === 'circle' || type === 'fill-extrusion' || (type === 'fill' && id.includes('building'))) {
            try {
              m.setLayoutProperty(id, 'visibility', 'none')
            } catch {
              /* ignore */
            }
          }
        }
        // soft glow for demo listeners
        m.addSource('glow', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: PINS.map((p) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) },
        })
        m.addLayer({
          id: 'glow',
          type: 'heatmap',
          source: 'glow',
          paint: {
            'heatmap-intensity': 1.6,
            'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 1, 14, 4, 60, 6, 110],
            'heatmap-color': [
              'interpolate', ['linear'], ['heatmap-density'],
              0, 'rgba(0,0,0,0)',
              0.15, 'rgba(0,229,255,0.5)',
              0.4, 'rgba(176,38,255,0.75)',
              0.7, 'rgba(255,0,170,0.9)',
              1, 'rgba(255,120,200,1)',
            ],
            'heatmap-opacity': 0.9,
          },
        })
      })

      // demo pins (HTML markers, hidden until the map page appears)
      for (const p of PINS) {
        const el = document.createElement('div')
        el.className = 'gs-pin'
        el.style.setProperty('--h', String(p.hue))
        el.innerHTML = `<span class="gs-av">${p.name}</span><span class="gs-tip"><b>${p.song}</b>${p.artist}</span>`
        markers.push(new mapboxgl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m))
      }

      let spin = 20
      let last = performance.now()
      const target = { lng: 10, lat: 49, zoom: 4.1, pitch: 48, bearing: -8 }

      const frame = (now: number) => {
        raf = requestAnimationFrame(frame)
        const dt = Math.min(64, now - last)
        last = now
        const st = stageRef.current
        if (!st) return
        const rect = st.getBoundingClientRect()
        const total = st.offsetHeight - window.innerHeight
        const p = clamp(-rect.top / Math.max(1, total))
        // camera path: spin on the globe, then pull in to the map page
        const phase = smooth(0.28, 0.78, p)
        if (!reduce && p < 0.3) spin -= dt * 0.006
        let d = ((target.lng - spin + 540) % 360) - 180
        const lng = spin + d * phase
        const lat = 20 + (target.lat - 20) * phase
        const zoom = 1.5 + 0.35 * smooth(0, 0.3, p) + (target.zoom - 1.85) * phase
        m.jumpTo({ center: [lng, lat], zoom, pitch: target.pitch * phase, bearing: target.bearing * phase })
        // overlays
        if (heroRef.current) {
          const o = 1 - smooth(0.06, 0.26, p)
          heroRef.current.style.opacity = String(o)
          heroRef.current.style.transform = `translateY(${-(1 - o) * 60}px) scale(${1 - (1 - o) * 0.04})`
          heroRef.current.style.pointerEvents = o < 0.2 ? 'none' : 'auto'
        }
        if (uiRef.current) {
          const o = smooth(0.62, 0.85, p)
          uiRef.current.style.opacity = String(o)
          uiRef.current.style.transform = `translateY(${(1 - o) * 40}px)`
          uiRef.current.style.pointerEvents = o > 0.5 ? 'auto' : 'none'
        }
        if (hintRef.current) hintRef.current.style.opacity = String(1 - smooth(0.02, 0.1, p))
        const pinsO = smooth(0.7, 0.9, p)
        for (const mk of markers) mk.getElement().style.opacity = String(pinsO)
      }
      raf = requestAnimationFrame(frame)
    })()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      for (const mk of markers) mk.remove()
      map?.remove()
    }
  }, [])

  return (
    <section className="gs" ref={stageRef} id="map">
      <div className="gs-sticky">
        <div className="gs-fallback" aria-hidden="true" />
        <div className="gs-map" ref={mapEl} />
        <div className="gs-vignette" aria-hidden="true" />
        <div className="gs-hero" ref={heroRef}>{hero}</div>
        <div className="gs-hint" ref={hintRef} aria-hidden="true">
          <span>Scroll</span>
          <i />
        </div>
        <div className="gs-ui" ref={uiRef}>
          <div className="gs-top">
            <span className="gs-chip live"><i /> LIVE</span>
            <span className="gs-chip">Friends nearby</span>
          </div>
          <aside className="gs-panel">
            <h4>Now playing near you</h4>
            <ul>
              {PINS.slice(0, 4).map((p) => (
                <li key={p.song}>
                  <span className="gs-av sm" style={{ ['--h' as string]: p.hue }}>{p.name}</span>
                  <div>
                    <b>{p.song}</b>
                    <small>{p.artist}</small>
                  </div>
                </li>
              ))}
            </ul>
            <p className="gs-soon">More live info on this map is coming soon.</p>
          </aside>
        </div>
      </div>
    </section>
  )
}
