import { mount } from 'svelte'
import { registerSW } from 'virtual:pwa-register'
import './app.css'
import App from './App.svelte'
import { i18n } from './lib/i18n.svelte'
import { store } from './lib/store.svelte'

const update = registerSW({
  onNeedRefresh: () => store.notify(i18n.t.newVersion, i18n.t.update, () => void update(true)),
})

export default mount(App, { target: document.getElementById('app')! })
