import { useEffect, useRef, useState, type ReactNode } from 'react'
import Aurora from './components/Aurora'
import GradientText from './components/GradientText'
import ShinyText from './components/ShinyText'
import BlurText from './components/BlurText'
import GlassSurface from './components/GlassSurface'
import LightRays from './components/LightRays'
import Particles from './components/Particles'
import Magnet from './components/Magnet'
import StarBorder from './components/StarBorder'
import TiltedCard from './components/TiltedCard'
import ScrollVelocity from './components/ScrollVelocity'
import BorderGlow from './components/BorderGlow'
import LogoLoop from './components/LogoLoop'
import ClickSpark from './components/ClickSpark'
import './App.css'

const API = 'https://geobeats-api-0zag.onrender.com'
const MAIL = 'support@geobeats.live'
const BETA = `mailto:${MAIL}?subject=GeoBeats%20beta%20access`

function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true)
          io.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={ref} className={`reveal${shown ? ' in' : ''}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  )
}

function Phone({ src, alt, size = 300, floating = true }: { src: string; alt: string; size?: number; floating?: boolean }) {
  const h = Math.round(size * 2.17)
  return (
    <div className="phone" style={{ width: size, height: h }}>
      <TiltedCard
        imageSrc={src}
        altText={alt}
        containerWidth={size}
        containerHeight={h}
        imageWidth={size}
        imageHeight={h}
        radius={38}
        rotateAmplitude={10}
        scaleOnHover={1.04}
        glare={0.35}
        shadow={0.6}
        floating={floating}
        showTooltip={false}
      />
    </div>
  )
}

const features = [
  { icon: '🌍', title: 'A live map of music', text: 'Friends appear as their profile picture on a 3D globe, with the song they are playing right now.' },
  { icon: '🎧', title: 'Listen along', text: 'Tap a friend and hit JOIN. Your Spotify plays the same song at the same moment. Leave and your music stops.' },
  { icon: '🫧', title: 'Round group grid', text: 'People at one spot share one pin. Tap it for a zoomable honeycomb of everyone, then tap a face for their song.' },
  { icon: '⌚', title: 'On your wrist', text: 'A native Wear OS app puts the same map on your Pixel Watch, with the song card a tap away.' },
  { icon: '📡', title: 'Song Radar', text: 'Hear something you love out in the world? Record a few seconds and share what is playing around you.' },
  { icon: '🕶️', title: 'Private when you want', text: 'Go private and disappear from the map until you choose to come back.' },
]

const chapters = [
  {
    eyebrow: 'LIVE MAP',
    title: 'See the world by what it is playing',
    text: 'A 3D globe with every friend as a glowing pin. Zoom into a city and watch songs change in real time. No feeds, no scrolling, just a map.',
    shot: '/shots/map.png',
    alt: 'GeoBeats live map showing friends and their songs',
  },
  {
    eyebrow: 'LISTEN ALONG',
    title: 'One tap and you are in sync',
    text: 'Open anyone’s song card, react with an emoji, or join their session. GeoBeats starts the same track on your Spotify and keeps you in step.',
    shot: '/shots/song.png',
    alt: 'GeoBeats song card with listen along button',
  },
  {
    eyebrow: 'GROUPS',
    title: 'A crowd becomes a constellation',
    text: 'When a lot of people are in one place, the pin turns into a round, zoomable honeycomb. Pinch to spread everyone out, tap a face to see their song.',
    shot: '/shots/group.png',
    alt: 'GeoBeats group grid of users at one place',
  },
]

const logos = ['Spotify', 'Mapbox', 'Android', 'Wear OS', 'Pixel Watch', 'React Native', 'FastAPI', 'MongoDB'].map((t) => ({
  node: <span className="logo-chip">{t}</span>,
  title: t,
}))

export default function App() {
  return (
    <ClickSpark sparkColor="#c9a3ff" sparkCount={9} sparkRadius={22} duration={500}>
      <div className="aurora-bg" aria-hidden="true">
        <Aurora colorStops={['#B026FF', '#FF00AA', '#00E5FF']} amplitude={1.1} blend={0.6} speed={0.6} />
      </div>

      <header className="nav-wrap">
        <GlassSurface width="min(940px, 94vw)" height={60} borderRadius={999} blur={14} backgroundOpacity={0.12} className="nav-glass">
          <div className="nav">
            <a className="brand" href="#top">
              <span className="logo-dot" />
              GeoBeats
            </a>
            <nav>
              <a href="#showcase">The app</a>
              <a href="#features">Features</a>
              <a href="#watch">Watch</a>
              <a href="#get">Get access</a>
            </nav>
            <a className="nav-cta" href={BETA}>Join beta</a>
          </div>
        </GlassSurface>
      </header>

      <main id="top">
        <section className="hero">
          <div className="rays" aria-hidden="true">
            <LightRays raysOrigin="top-center" raysColor="#b026ff" raysSpeed={0.7} lightSpread={1.1} rayLength={1.6} intensity={0.9} followMouse mouseInfluence={0.08} />
          </div>
          <div className="hero-inner">
            <div className="hero-copy">
              <ShinyText text="MUSIC, ON A MAP" color="#c9a3ff" shineColor="#ffffff" speed={3} className="eyebrow" />
              <h1 aria-label="Hear the world, live.">
                <BlurText text="Hear the world," delay={90} animateBy="words" direction="top" className="h1-line" />
                <GradientText colors={['#FF00AA', '#B026FF', '#4F8BFF', '#00E5FF']} animationSpeed={6}>
                  live.
                </GradientText>
              </h1>
              <p className="lead">
                See where your friends are and what they are playing on Spotify. Tap a pin, hear what they hear. On your phone and on your wrist.
              </p>
              <div className="cta">
                <Magnet padding={60} magnetStrength={3}>
                  <StarBorder as="a" href={BETA} color="#ff00aa" trailColor="#00e5ff" duration={5} thickness={2} radius={999} className="star-btn">
                    Get beta access
                  </StarBorder>
                </Magnet>
                <a className="btn ghost" href="#showcase">See the app</a>
              </div>
              <p className="fine">Android and Wear OS. Needs a Spotify account; listen along needs Premium.</p>
            </div>
            <div className="hero-phones">
              <div className="ph ph-l"><Phone src="/shots/cluster.png" alt="Cluster grid" size={210} /></div>
              <div className="ph ph-c"><Phone src="/shots/map.png" alt="Live map" size={290} /></div>
              <div className="ph ph-r"><Phone src="/shots/song.png" alt="Song card" size={210} /></div>
            </div>
          </div>
        </section>

        <div className="band" aria-hidden="true">
          <ScrollVelocity
            texts={['LIVE MAP · LISTEN ALONG · SONG RADAR · WEAR OS ·', 'GROUP GRID · PRIVATE MODE · SPOTIFY ·']}
            velocity={40}
            fontSize="clamp(34px, 6vw, 64px)"
            fontWeight={800}
            color="rgba(255,255,255,0.9)"
            outlineAlternate
            numCopies={6}
          />
        </div>

        <section id="showcase" className="section">
          <Reveal>
            <h2 className="h2">
              <GradientText colors={['#c9a3ff', '#ffffff', '#7fe9ff']} animationSpeed={8}>
                Built around one idea
              </GradientText>
            </h2>
            <p className="sub">Music is better when you can see who it belongs to.</p>
          </Reveal>
          {chapters.map((c, i) => (
            <div key={c.title} className={`chapter${i % 2 ? ' flip' : ''}`}>
              <Reveal>
                <div className="chapter-copy">
                  <span className="kicker">{c.eyebrow}</span>
                  <h3>{c.title}</h3>
                  <p>{c.text}</p>
                </div>
              </Reveal>
              <Reveal delay={120}>
                <div className="chapter-shot">
                  <div className="halo" aria-hidden="true" />
                  <Phone src={c.shot} alt={c.alt} size={280} />
                </div>
              </Reveal>
            </div>
          ))}
        </section>

        <section id="watch" className="section watch">
          <Reveal>
            <div className="watch-card">
              <div className="chapter-copy">
                <span className="kicker">WEAR OS</span>
                <h3>The whole map, on your wrist</h3>
                <p>
                  A native Pixel Watch app with the same neon globe, round group grid and song cards. Glance down, see who is playing what, and
                  tap in.
                </p>
              </div>
              <div className="watch-shot">
                <div className="halo" aria-hidden="true" />
                <div className="watch-frame">
                  <img src="/shots/watch.png" alt="GeoBeats on a Pixel Watch" loading="lazy" />
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        <section id="features" className="section">
          <Reveal>
            <h2 className="h2">Everything on one map</h2>
          </Reveal>
          <div className="bento">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={i * 70}>
                <BorderGlow
                  className="card"
                  backgroundColor="#0d0818"
                  glowColor="280 90 65"
                  colors={['#ff00aa', '#b026ff', '#00e5ff']}
                  borderRadius={22}
                >
                  <div className="card-body">
                    <div className="card-icon" aria-hidden="true">{f.icon}</div>
                    <h3>{f.title}</h3>
                    <p>{f.text}</p>
                  </div>
                </BorderGlow>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="section tight">
          <LogoLoop logos={logos} speed={60} logoHeight={44} gap={28} fadeOut fadeOutColor="#05050a" pauseOnHover ariaLabel="Technology" />
        </section>

        <section id="get" className="get">
          <div className="get-bg" aria-hidden="true">
            <Particles particleCount={160} particleSpread={10} speed={0.08} particleColors={['#b026ff', '#ff00aa', '#00e5ff']} particleBaseSize={90} alphaParticles />
          </div>
          <div className="get-inner">
            <Reveal>
              <h2 className="h2 big">
                <GradientText colors={['#FF00AA', '#B026FF', '#4F8BFF', '#00E5FF']} animationSpeed={6}>
                  Ready to hear the map?
                </GradientText>
              </h2>
              <p className="lead small">
                GeoBeats is in private beta. Spotify limits how many people can sign in to an app that is still in testing, so we add testers by
                hand. Send us the email you use for Spotify and we will add you.
              </p>
              <div className="cta center">
                <Magnet padding={70} magnetStrength={3}>
                  <StarBorder as="a" href={BETA} color="#ff00aa" trailColor="#00e5ff" duration={4} thickness={2} radius={999} className="star-btn big">
                    Ask for beta access
                  </StarBorder>
                </Magnet>
              </div>
              <div className="stores">
                <div className="store"><strong>Android</strong><span>Private beta</span></div>
                <div className="store"><strong>Wear OS</strong><span>Pixel Watch, private beta</span></div>
                <div className="store"><strong>iOS</strong><span>In the works</span></div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="footer">
        <span>© {new Date().getFullYear()} GeoBeats</span>
        <nav>
          <a href={`${API}/api/privacy`}>Privacy</a>
          <a href={`${API}/api/support`}>Support</a>
          <a href={`mailto:${MAIL}`}>{MAIL}</a>
        </nav>
        <p className="disclaimer">GeoBeats is an independent app and is not affiliated with or endorsed by Spotify.</p>
      </footer>
    </ClickSpark>
  )
}
