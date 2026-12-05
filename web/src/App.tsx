import Aurora from './components/Aurora'
import GradientText from './components/GradientText'
import ShinyText from './components/ShinyText'
import SpotlightCard from './components/SpotlightCard'
import './App.css'

const API = 'https://geobeats-api-0zag.onrender.com'
const MAIL = 'support@geobeats.live'

const features = [
  {
    icon: '🌍',
    title: 'A live map of music',
    text: 'See your friends on a 3D globe, each as their profile picture, with the song they are playing right now.',
  },
  {
    icon: '🎧',
    title: 'Listen along',
    text: 'Tap a friend, hit JOIN, and your Spotify plays the same song at the same moment. Leave and your music stops.',
  },
  {
    icon: '🫧',
    title: 'Groups at one spot',
    text: 'When people are in the same place they share one pin with a +N badge. Tap it for a round, zoomable grid of everyone.',
  },
  {
    icon: '⌚',
    title: 'On your wrist',
    text: 'A native Wear OS app puts the same map on your Pixel Watch, with the song card a tap away.',
  },
  {
    icon: '📡',
    title: 'Song Radar',
    text: 'Hear something you love out in the world? Record a few seconds and share what is playing around you.',
  },
  {
    icon: '🕶️',
    title: 'Private when you want',
    text: 'Switch to a private session and disappear from the map until you choose to come back.',
  },
]

const steps = [
  { n: '1', title: 'Sign in with Spotify', text: 'One tap. GeoBeats only reads what you are playing and controls playback on your own phone.' },
  { n: '2', title: 'Share your spot', text: 'Your location and now playing update every few seconds while the app is open.' },
  { n: '3', title: 'Tap and listen', text: "Open anyone's song card, react with an emoji, or join their session." },
]

export default function App() {
  return (
    <>
      <div className="aurora-bg" aria-hidden="true">
        <Aurora colorStops={['#B026FF', '#FF00AA', '#00E5FF']} amplitude={1.1} blend={0.6} speed={0.6} />
      </div>

      <header className="nav">
        <a className="brand" href="#top">
          <span className="logo-dot" />
          GeoBeats
        </a>
        <nav>
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#get">Get the app</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <ShinyText text="MUSIC, ON A MAP" color="#c9a3ff" shineColor="#ffffff" speed={3} className="eyebrow" />
          <h1>
            <GradientText colors={['#FF00AA', '#B026FF', '#4F8BFF', '#00E5FF']} animationSpeed={6}>
              GeoBeats
            </GradientText>
          </h1>
          <p className="lead">
            See where your friends are and what they are listening to on Spotify, live. Tap a pin, hear what they hear.
          </p>
          <div className="cta">
            <a className="btn primary" href="#get">Get the app</a>
            <a className="btn ghost" href="#features">See what it does</a>
          </div>
          <p className="fine">Android and Wear OS. Needs a Spotify account; listen along needs Spotify Premium.</p>
        </section>

        <section id="features" className="section">
          <h2>Everything on one map</h2>
          <div className="grid">
            {features.map((f) => (
              <SpotlightCard key={f.title} className="card" spotlightColor="rgba(176, 38, 255, 0.35)">
                <div className="card-icon" aria-hidden="true">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </SpotlightCard>
            ))}
          </div>
        </section>

        <section id="how" className="section">
          <h2>How it works</h2>
          <ol className="steps">
            {steps.map((s) => (
              <li key={s.n}>
                <span className="num">{s.n}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="get" className="section get">
          <h2>Get GeoBeats</h2>
          <p className="lead small">
            GeoBeats is in private beta. Spotify limits how many people can sign in to an app that is still in testing,
            so we add testers by hand. Send us the email address you use for Spotify and we will add you.
          </p>
          <div className="stores">
            <div className="store"><strong>Android</strong><span>Private beta</span></div>
            <div className="store"><strong>Wear OS</strong><span>Pixel Watch, private beta</span></div>
            <div className="store"><strong>iOS</strong><span>In the works</span></div>
          </div>
          <a className="btn primary" href={`mailto:${MAIL}?subject=GeoBeats%20beta%20access`}>
            Ask for beta access
          </a>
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
    </>
  )
}
