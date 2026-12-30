import { mount } from 'svelte'
import './styles/fonts.css'
import './styles/theme.css'
import App from './App.svelte'
import { boot } from './lib/wizard'

// A panel that has been set up opens as it was left; a new one opens blank (src/lib/wizard)
boot()

export default mount(App, { target: document.body })
