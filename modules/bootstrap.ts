import * as path from 'path'
import * as fs from 'fs-extra'
import { app, session } from 'electron'
import log from 'electron-log'
import imagine from './backend/app'
import updater from './backend/updater'
import { IS_DEV } from './common/env'
import { cleanTmpdir } from './common/file-utils'
import { setup as setupLocales } from './locales'
import store from './backend/configStore'

// Disable GPU shader disk cache to prevent corruption that causes white screen
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')

/**
 * Clean problematic Chromium cache subdirectories from userData.
 * Preserves config.json (user settings) and logs/ (debugging).
 * This prevents the white-screen-on-relaunch bug caused by
 * corrupted GPUCache, Code Cache, or orphaned electron-store temp files.
 */
export function cleanAppCache() {
  try {
    const userDataPath = app.getPath('userData')

    const cacheDirsToClean = [
      'GPUCache',
      'Code Cache',
      'Cache',
      'blob_storage',
      'Session Storage',
      'Local Storage',
      'Service Worker',
      'DawnCache',
      'DawnWebGPUCache',
    ]

    for (const dir of cacheDirsToClean) {
      const dirPath = path.resolve(userDataPath, dir)
      try {
        fs.removeSync(dirPath)
      } catch (e) {
        log.warn(`cleanAppCache: failed to remove ${dirPath}`, e)
      }
    }

    // Remove orphaned electron-store temp files
    try {
      const files = fs.readdirSync(userDataPath)
      for (const file of files) {
        if (file.endsWith('.tmp') || file.includes('.tmp-')) {
          try {
            fs.removeSync(path.resolve(userDataPath, file))
          } catch (e) {
            log.warn(`cleanAppCache: failed to remove tmp file ${file}`, e)
          }
        }
      }
    } catch (e) {
      log.warn('cleanAppCache: failed to read userData directory', e)
    }

    log.info('cleanAppCache: cache cleanup completed')
  } catch (e) {
    log.error('cleanAppCache: failed', e)
  }
}

cleanTmpdir()

log.transports.file.level = 'info'

app.on('ready', () => {
  log.info('app launch', process.argv)

  // Clean corrupted cache on startup to prevent white screen
  cleanAppCache()

  // Clear Chromium session cache
  session.defaultSession.clearCache().catch((err) => {
    log.warn('Failed to clear session cache:', err)
  })

  imagine.receiveFiles(process.argv.slice(1))

  setupLocales(app.getLocale())

  if (IS_DEV) {
    // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
    require('./dev/dev').start().then(() => {
      imagine.start('http://localhost:9999/')
    })
  } else {
    imagine.start(`file://${path.resolve(app.getAppPath(), 'dist/web/index.html')}`)
    if(store.get("checkupdate", true))updater.checkForUpdates()
  }
})

// Clean cache on exit for next launch (if user has not disabled it)
app.on('will-quit', () => {
  const cachePurgeEnabled = store.get('cachepurge', true)
  if (cachePurgeEnabled) {
    log.info('app will-quit: cleaning cache')
    cleanAppCache()
  }
  cleanTmpdir()
})

app.on('open-file', (e, filePath) => {
  imagine.receiveFiles([filePath])
})
