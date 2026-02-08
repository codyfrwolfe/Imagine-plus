import React from 'react'
import ReactDOM from 'react-dom'
import store from './store/store'
import App from './App'
import { IpcChannel } from '../common/types'
import JobRunner from './store/job-runner'
import subscribe from './store/subscribe'
import listenIpc from './ipc/listen'
import { imagineAPI } from '../bridge/web'
import { setup as setupLocales } from '../locales'

setupLocales(navigator.language)

// Initialize theme from stored preference (default to dark)
// Uses async ipcInvoke; index.html already has data-theme="dark" so no flash
;(async () => {
  try {
    const savedTheme = await imagineAPI?.ipcInvoke('store-get', { key: 'theme', def: 'dark' })
    if (savedTheme) {
      document.documentElement.setAttribute('data-theme', savedTheme)
    }
  } catch (e) {
    // Fallback already set in index.html
  }
})()

const runner = new JobRunner()
runner.watch(store)
subscribe(store)
listenIpc()

imagineAPI?.ipcSend(IpcChannel.READY, null)

ReactDOM.render(
  React.createElement(App),
  document.getElementById('app'),
)
