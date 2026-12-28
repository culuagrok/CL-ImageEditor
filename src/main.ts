import { mount } from 'svelte'
import { registerSW } from 'virtual:pwa-register'
import './app.css'
import App from './App.svelte'
import { store } from './lib/store.svelte'

const update = registerSW({
  onNeedRefresh: () => store.notify('Có bản mới', 'Cập nhật', () => void update(true)),
})

export default mount(App, { target: document.getElementById('app')! })
