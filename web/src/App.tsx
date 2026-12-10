import { useEffect, useRef, useState, type ReactNode } from 'react'
import Aurora from './components/Aurora'
import GradientText from './components/GradientText'
import ShinyText from './components/ShinyText'
import BlurText from './components/BlurText'
import GlassSurface from './components/GlassSurface'
import GlobeStage from './components/GlobeStage'
import Particles from './components/Particles'
import Magnet from './components/Magnet'
import StarBorder from './components/StarBorder'
import TiltedCard from './components/TiltedCard'
import ScrollVelocity from './components/ScrollVelocity'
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
  const h = Math.round(size * 2.123)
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
        parallax={0}
        floating={floating}
        showTooltip={false}
      />
    </div>
  )
}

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
    eyebrow: 'SEARCH',
    title: 'Find any song, play it now',
    text: 'Search all of Spotify from the map. Tap a result to play it right away, or hit + to add it to your queue. You can search for people too.',
    shot: '/shots/search.png',
    alt: 'GeoBeats search for songs and people',
  },
  {
    eyebrow: 'RADIO',
    title: 'Start your own station',
    text: 'Name it, pick a genre and a colour, and open your studio. Set a stream title, line up a queue of songs, and go live. The queue rolls on by itself while your listeners chat.',
    shot: '/shots/radio-studio.png',
    alt: 'GeoBeats live studio with a stream preview, now playing and song queue',
  },
  {
    eyebrow: 'LIVE CHAT',
    title: 'Talk to your listeners',
    text: 'Listeners tune in from the radio screen and hear your song on their own Spotify, started at the same moment. Chat with them live while you play, skip ahead, or take a talk break.',
    shot: '/shots/radio-chat.png',
    alt: 'GeoBeats studio live chat with a message from the host',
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
              <img className="logo-img" src="/logo.png" alt="" width="34" height="34" />
              GeoBeats
            </a>
            <nav>
              <a href="#showcase">The app</a>
              <a href="#radio">Radio</a>
              <a href="#get">Get access</a>
            </nav>
            <a className="nav-cta" href={BETA}>Join beta</a>
          </div>
        </GlassSurface>
      </header>

      <main id="top">
        <GlobeStage
          hero={
            <div className="hero-copy">
              <ShinyText text="MUSIC, ON A MAP" color="#c9a3ff" shineColor="#ffffff" speed={3} className="eyebrow" />
              <h1 aria-label="Hear the world, live.">
                <BlurText text="Hear the world," delay={90} animateBy="words" direction="top" className="h1-line" />
                <GradientText colors={['#FF00AA', '#B026FF', '#4F8BFF', '#00E5FF']} animationSpeed={6}>
                  live.
                </GradientText>
              </h1>
              <p className="lead">
                See where your friends are and what they are playing on Spotify. Tap a pin, hear what they hear, or start your own live radio station. On your phone and on your wrist.
              </p>
              <a className="radio-pill" href="#radio">
                <i aria-hidden="true" />
                <b>NEW · RADIO</b>
                <span>Start your own station and go live from your phone</span>
              </a>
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
          }
        />

        <div className="band" aria-hidden="true">
          <ScrollVelocity
            texts={['LIVE MAP · LISTEN ALONG · RADIO · SONG RADAR · WEAR OS ·', 'LIVE STUDIO · GROUP GRID · PRIVATE MODE · SPOTIFY ·']}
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
            <div key={c.title} id={c.eyebrow === 'RADIO' ? 'radio' : undefined} className={`chapter${i % 2 ? ' flip' : ''}`}>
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
