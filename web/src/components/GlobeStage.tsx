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

// demo listeners: AI-generated portraits, not real users
type Pin = { img: string; lng: number; lat: number; hue: number; song: string; artist: string; name: string }
const HERO_PINS: Pin[] = [
  { img: '/avatars/u0.jpg', lng: -0.12, lat: 51.5, hue: 290, song: 'Midnight City', artist: 'M83', name: 'Maya' },
  { img: '/avatars/u3.jpg', lng: 13.4, lat: 52.52, hue: 330, song: 'Sunset Lover', artist: 'Petit Biscuit', name: 'Jonas' },
  { img: '/avatars/u2.jpg', lng: 2.35, lat: 48.85, hue: 200, song: 'Genesis', artist: 'Grimes', name: 'Camille' },
  { img: '/avatars/u1.jpg', lng: 18.07, lat: 59.33, hue: 270, song: 'Dancing On My Own', artist: 'Robyn', name: 'Elin' },
  { img: '/avatars/u4.jpg', lng: 12.5, lat: 41.9, hue: 180, song: 'Redbone', artist: 'Childish Gambino', name: 'Luca' },
]

// 48 more demo listeners around the world: [name, lng, lat, song, artist]. Avatars cycle through the five portraits.
const WORLD: [string, number, number, string, string][] = [
  ['Noah', -74.0, 40.7, 'Electric Feel', 'MGMT'], ['Ava', -118.2, 34.05, 'Ribs', 'Lorde'],
  ['Diego', -99.1, 19.4, 'Safaera', 'Bad Bunny'], ['Valentina', -74.1, 4.7, 'Hawai', 'Maluma'],
  ['Mateo', -77.0, -12.0, 'Bailando', 'Enrique Iglesias'], ['Beatriz', -46.6, -23.5, 'Garota de Ipanema', 'Stan Getz'],
  ['Lucas', -58.4, -34.6, 'De Música Ligera', 'Soda Stereo'], ['Camila', -70.7, -33.4, 'Tren al Sur', 'Los Prisioneros'],
  ['Emma', -79.4, 43.7, 'Blinding Lights', 'The Weeknd'], ['Liam', -123.1, 49.3, 'Take Me Out', 'Franz Ferdinand'],
  ['Katla', -21.9, 64.1, 'Svefn-g-englar', 'Sigur Rós'], ['Aoife', -6.3, 53.3, 'Linger', 'The Cranberries'],
  ['Inês', -9.1, 38.7, 'Ó Gente da Minha Terra', 'Mariza'], ['Pablo', -3.7, 40.4, 'La Camisa Negra', 'Juanes'],
  ['Sanne', 4.9, 52.4, 'Titanium', 'David Guetta'], ['Astrid', 10.7, 59.9, 'Dancing Queen', 'ABBA'],
  ['Kasia', 21.0, 52.2, 'Tyle słońca w całym mieście', 'Anna Jantar'], ['Eleni', 23.7, 38.0, 'My Number One', 'Helena Paparizou'],
  ['Emre', 29.0, 41.0, 'Kuzu Kuzu', 'Tarkan'], ['Layla', 31.2, 30.0, 'Tamally Maak', 'Amr Diab'],
  ['Chidi', 3.4, 6.5, 'Essence', 'Wizkid'], ['Wanjiru', 36.8, -1.3, 'Suzanna', 'Sauti Sol'],
  ['Thando', 18.4, -33.9, 'Jerusalema', 'Master KG'], ['Yasmine', -7.6, 33.6, 'Lm3allem', 'Saad Lamjarred'],
  ['Omar', 55.3, 25.2, 'Habibi Ya Nour El Ain', 'Amr Diab'], ['Priya', 72.9, 19.1, 'Kun Faya Kun', 'A. R. Rahman'],
  ['Arjun', 77.2, 28.6, 'Tum Hi Ho', 'Arijit Singh'], ['Ploy', 100.5, 13.8, 'LALISA', 'LISA'],
  ['Wei', 103.8, 1.35, 'Love Story', 'Taylor Swift'], ['Putri', 106.8, -6.2, 'Lathi', 'Weird Genius'],
  ['Joy', 121.0, 14.6, 'Mundo', 'IV of Spades'], ['Mei', 114.2, 22.3, 'Light Years Away', 'G.E.M.'],
  ['Jiwoo', 127.0, 37.6, 'Dynamite', 'BTS'], ['Haru', 139.7, 35.7, 'Plastic Love', 'Mariya Takeuchi'],
  ['Sora', 135.5, 34.7, 'Lemon', 'Kenshi Yonezu'], ['Lin', 121.5, 31.2, 'Qilixiang', 'Jay Chou'],
  ['Jack', 151.2, -33.9, 'The Less I Know the Better', 'Tame Impala'], ['Chloe', 145.0, -37.8, 'Pursuit of Happiness', 'Kid Cudi'],
  ['Aroha', 174.8, -36.8, 'Royals', 'Lorde'], ['Kai', -157.9, 21.3, 'Somewhere Over the Rainbow', 'Israel Kamakawiwoʻole'],
  ['Jordan', -87.6, 41.9, 'Closer', 'Kings of Leon'], ['Sofia', -80.2, 25.8, 'Danza Kuduro', 'Don Omar'],
  ['Yoel', -82.4, 23.1, 'Chan Chan', 'Buena Vista Social Club'], ['Nikita', 37.6, 55.8, 'Life', 'Zivert'],
  ['Nino', 44.8, 41.7, 'Suliko', 'Nani Bregvadze'], ['Noa', 34.8, 32.1, 'Toy', 'Netta'],
  ['Hamza', 67.0, 24.9, 'Pasoori', 'Ali Sethi'], ['Felix', 16.4, 48.2, 'Rock Me Amadeus', 'Falco'],
  ['Zoe', -73.9, 40.8, 'Dreams', 'Fleetwood Mac'], ['Ethan', -74.1, 40.6, 'Heat Waves', 'Glass Animals'], ['Mia', -118.3, 34.1, 'Levitating', 'Dua Lipa'],
  ['Leo', -118.1, 34.0, 'Space Song', 'Beach House'], ['Yuki', 139.8, 35.6, 'Idol', 'YOASOBI'], ['Ren', 139.6, 35.8, 'Pretender', 'Official HIGE DANdism'],
  ['Bruno', -46.7, -23.6, 'Ai Se Eu Te Pego', 'Michel Teló'], ['Rafa', -46.5, -23.4, 'Mas Que Nada', 'Sergio Mendes'], ['Anil', 72.8, 19.2, 'Kesariya', 'Arijit Singh'],
  ['Sana', 73.0, 19.0, 'Chaiyya Chaiyya', 'Sukhwinder Singh'], ['Tunde', 3.5, 6.6, 'Last Last', 'Burna Boy'], ['Ife', 3.3, 6.4, 'Calm Down', 'Rema'],
  ['Zoe', -73.9, 40.8, 'Dreams', 'Fleetwood Mac'], ['Ethan', -74.1, 40.6, 'Heat Waves', 'Glass Animals'], ['Mia', -118.3, 34.1, 'Levitating', 'Dua Lipa'],
  ['Leo', -118.1, 34.0, 'Space Song', 'Beach House'], ['Yuki', 139.8, 35.6, 'Idol', 'YOASOBI'], ['Ren', 139.6, 35.8, 'Pretender', 'Official HIGE DANdism'],
  ['Bruno', -46.7, -23.6, 'Ai Se Eu Te Pego', 'Michel Teló'], ['Rafa', -46.5, -23.4, 'Mas Que Nada', 'Sergio Mendes'], ['Anil', 72.8, 19.2, 'Kesariya', 'Arijit Singh'],
  ['Sana', 73.0, 19.0, 'Chaiyya Chaiyya', 'Sukhwinder Singh'], ['Tunde', 3.5, 6.6, 'Last Last', 'Burna Boy'], ['Ife', 3.3, 6.4, 'Calm Down', 'Rema'],
]
const WORLD_PINS: Pin[] = WORLD.map(([name, lng, lat, song, artist], i) => ({
  img: `/avatars/u${i % 5}.jpg`, lng, lat, hue: (i * 37) % 360, song, artist, name,
}))
const PINS: Pin[] = [...HERO_PINS, ...WORLD_PINS]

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
            'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 1, 22, 2, 34, 4, 60, 6, 110],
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
        el.innerHTML = `<div class="gs-in"><div class="gs-ava"><img class="gs-av" src="${p.img}" alt="" width="44" height="44"><b class="gs-badge"></b></div><span class="gs-name">${p.name}</span><span class="gs-tip"><b>${p.song}</b>${p.artist}</span></div>`
        markers.push(new mapboxgl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m))
      }

      let spin = 20
      let tick = 0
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
        const phase = smooth(0.42, 0.82, p)
        if (!reduce && p < 0.45) spin -= dt * 0.006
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
        // listeners appear one by one while the globe spins, then grow as the camera pulls in
        const grow = 0.5 + 0.5 * phase
        // group nearby listeners like the app does: lead avatar + "+N" badge + "Name + N others"
        if (++tick % 4 === 0) {
          const R = 62 * grow
          const rad = Math.PI / 180
          const facing = (p: Pin) => {
            const dl = (p.lng - lng) * rad
            return Math.sin(lat * rad) * Math.sin(p.lat * rad) + Math.cos(lat * rad) * Math.cos(p.lat * rad) * Math.cos(dl) > 0.12
          }
          const pts = PINS.map((pin) => (facing(pin) ? m.project([pin.lng, pin.lat]) : null))
          const lead = new Array<number>(PINS.length).fill(-1)
          const size = new Array<number>(PINS.length).fill(0)
          for (let i = 0; i < PINS.length; i++) {
            const a = pts[i]
            if (!a || lead[i] >= 0) continue
            lead[i] = i
            size[i] = 1
            for (let j = i + 1; j < PINS.length; j++) {
              const b = pts[j]
              if (!b || lead[j] >= 0) continue
              if (Math.hypot(a.x - b.x, a.y - b.y) < R) {
                lead[j] = i
                size[i]++
              }
            }
          }
          markers.forEach((mk, i) => {
            const inner = mk.getElement().firstElementChild as HTMLElement | null
            if (!inner) return
            const hidden = lead[i] >= 0 && lead[i] !== i
            const n = lead[i] === i ? size[i] : 1
            const sig = hidden ? 'h' : String(n)
            if (inner.dataset.sig === sig) return
            inner.dataset.sig = sig
            inner.classList.toggle('gs-hide', hidden)
            inner.classList.toggle('gs-grp', n > 1)
            const badge = inner.querySelector('.gs-badge')
            const name = inner.querySelector('.gs-name')
            if (badge) badge.textContent = n > 1 ? `+${n - 1}` : ''
            if (name) name.textContent = n > 1 ? `${PINS[i].name} + ${n - 1} other${n > 2 ? 's' : ''}` : PINS[i].name
          })
        }
        markers.forEach((mk, i) => {
          const start = 0.02 + ((i * 7) % markers.length) / markers.length * 0.3
          const inner = mk.getElement().firstElementChild as HTMLElement | null
          if (!inner) return
          inner.style.setProperty('--o', String(smooth(start, start + 0.05, p)))
          inner.style.setProperty('--s', String(grow))
        })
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
                  <img className="gs-av sm" src={p.img} alt="" width="38" height="38" style={{ ['--h' as string]: p.hue }} />
                  <div>
                    <b>{p.song} · {p.artist}</b>
                    <small>{p.name}</small>
                  </div>
                </li>
              ))}
            </ul>
            <p className="gs-soon">Tap the mic to start your own live radio station.</p>
          </aside>
        </div>
      </div>
    </section>
  )
}
