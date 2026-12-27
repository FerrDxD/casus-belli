import App from './App.svelte'
import { mount } from 'svelte'
import { initRum } from './lib/rum.js'
import './app.css'

// A lazy route chunk 404s when this tab predates a deployment: the old
// bundle asks for a hashed file the new build replaced. Vite fires
// 'vite:preloadError' before the dynamic import rejects — reload once
// (guarded against loops) so the fresh index.html takes over.
window.addEventListener('vite:preloadError', () => {
  const key = 'cb:chunk-reload-at'
  const last = Number(sessionStorage.getItem(key) ?? 0)
  if (Date.now() - last < 10_000) return
  sessionStorage.setItem(key, String(Date.now()))
  window.location.reload()
})

const target = document.getElementById('app')!
// Drop the static boot skeleton from index.html before mounting Svelte.
target.replaceChildren()
const app = mount(App, { target })

initRum()

export default app
