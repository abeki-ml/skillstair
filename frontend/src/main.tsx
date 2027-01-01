import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { LazyMotion, MotionConfig, MotionGlobalConfig, domAnimation } from 'motion/react'
import './index.css'
import App from './App.tsx'
import { keepFieldInView, registerOffline, watchWebVitals } from './api'

// "Reduce motion" on this device: everything drawn by the motion library appears at once, fades too (index.css does the same for the CSS animations)
MotionGlobalConfig.skipAnimations = window.matchMedia('(prefers-reduced-motion: reduce)').matches

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </LazyMotion>
    </MotionConfig>
  </StrictMode>,
)

// The app keeps its own files, so it opens with no internet
registerOffline()
// While you work on your computer, the speed numbers are written in the console (nothing is sent anywhere)
watchWebVitals()
// On a phone, a field you tap is scrolled above the keyboard
keepFieldInView()
