import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ICONS } from './icons.jsx'

const ITEMS = [
  { to: '/catalogue', icon: 'catalogue', label: 'Artists' },
  { to: '/agenda', icon: 'agenda', label: 'Agenda & Actus' },
  { to: '/radio', icon: 'radio', label: 'Le Label²' },
  { to: '/le-label', icon: 'label', label: 'Le Label' }
]

// Rangée d'icônes façon MAD + traînée de particules qui SUIT le pointeur
// (canvas vanilla éphémère) : émise UNIQUEMENT au mouvement de la souris
// sur l'icône, jamais en boucle automatique.
export default function HomeIcons() {
  const canvasRef = useRef(null)
  const fxRef = useRef(null) // { spawn(el, x, y) } posé par l'effect
  const lastMove = useRef({ t: 0, x: -1e9, y: -1e9 }) // limite de débit du pointermove

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let particles = []
    let raf = null

    const resize = () => {
      canvas.width = window.innerWidth * devicePixelRatio
      canvas.height = window.innerHeight * devicePixelRatio
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // Particules émises à la position du pointeur, dirigées vers l'extérieur
    // de l'icône : l'effet « explose » en suivant le mouvement de la souris
    const spawn = (el, x, y) => {
      if (reduced) return
      // .icons-icon est un ENFANT du lien : querySelector (closest remonte aux ancêtres et renverrait null)
      const icon = el.querySelector('.icons-icon') || el.closest('.icons-icon')
      if (!icon) return
      const r = icon.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const color = getComputedStyle(icon).color || '#db0000'
      const base = Math.atan2(y - cy, x - cx)
      const n = 5 + Math.floor(Math.random() * 4)
      for (let i = 0; i < n; i++) {
        const angle = base + (Math.random() - 0.5) * 1.4
        const speed = 0.4 + Math.random() * 2.2
        particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.2,
          life: 1,
          decay: 0.006 + Math.random() * 0.01, // vie ~ 420 ms
          size: 1 + Math.random() * 2.2,
          color
        })
      }
      if (!raf) tick()
    }

    const tick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      particles = particles.filter((p) => p.life > 0)
      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.03
        p.vx *= 0.992
        p.vy *= 0.992
        p.life -= p.decay
        if (p.life <= 0) continue // jamais de rayon négatif dans arc()
        ctx.globalAlpha = p.life
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      raf = particles.length ? requestAnimationFrame(tick) : null
      if (!particles.length) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    }

    fxRef.current = { spawn }

    return () => {
      window.removeEventListener('resize', resize)
      if (raf) cancelAnimationFrame(raf)
      fxRef.current = null
    }
  }, [])

  // Émission uniquement au mouvement du pointeur, avec limite de débit :
  // pas de setInterval, aucune répétition tant que la souris ne bouge pas
  const onMove = (e) => {
    const fx = fxRef.current
    if (!fx) return
    const now = performance.now()
    const last = lastMove.current
    const dx = e.clientX - last.x
    const dy = e.clientY - last.y
    if (now - last.t < 40 || dx * dx + dy * dy < 16) return // < 40 ms ou déplacement < 4 px
    lastMove.current = { t: now, x: e.clientX, y: e.clientY }
    fx.spawn(e.currentTarget, e.clientX, e.clientY)
  }

  return (
    <>
      <canvas ref={canvasRef} className="icons-burst" aria-hidden="true" />
      <nav className="icons" aria-label="Accès rapide">
        <ul className="icons-list" role="list">
          {ITEMS.map((item) => (
            <li className="icons-item" key={item.to}>
              <Link
                className="icons-link"
                to={item.to}
                onPointerMove={onMove}
              >
                <span className="icons-icon">{ICONS[item.icon]}</span>
                <span className="icons-label">{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}
