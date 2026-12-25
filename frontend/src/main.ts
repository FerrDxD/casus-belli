import App from './App.svelte'
import { mount } from 'svelte'
import './app.css'

const target = document.getElementById('app')!
// Drop the static boot skeleton from index.html before mounting Svelte.
target.replaceChildren()
const app = mount(App, { target })

export default app
