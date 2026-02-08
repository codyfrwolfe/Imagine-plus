import * as path from 'path'
import * as os from 'os'
import { Worker } from 'worker_threads'
import log from 'electron-log'
import { IImageFile, IOptimizeOptions } from '../common/types'

interface PendingJob {
  resolve: (value: IImageFile) => void
  reject: (reason: Error) => void
}

interface WorkerEntry {
  worker: Worker
  busy: boolean
}

class OptimizeWorkerPool {
  private workers: WorkerEntry[] = []
  private queue: Array<{ id: string; image: IImageFile; options: IOptimizeOptions; resolve: (v: IImageFile) => void; reject: (e: Error) => void }> = []
  private pending = new Map<string, PendingJob>()
  private idCounter = 0

  constructor() {
    const workerCount = Math.max(os.cpus().length - 1, 1)
    const workerPath = path.resolve(__dirname, 'optimize-worker.js')

    log.info(`[WorkerPool] Spawning ${workerCount} optimize workers from ${workerPath}`)

    for (let i = 0; i < workerCount; i++) {
      const worker = new Worker(workerPath)
      const entry: WorkerEntry = { worker, busy: false }

      worker.on('message', (msg: { id: string; result?: IImageFile; error?: string }) => {
        const job = this.pending.get(msg.id)
        if (job) {
          this.pending.delete(msg.id)
          if (msg.error) {
            job.reject(new Error(msg.error))
          } else {
            job.resolve(msg.result!)
          }
        }
        entry.busy = false
        this.dispatch()
      })

      worker.on('error', (err) => {
        log.error('[WorkerPool] Worker error:', err)
      })

      this.workers.push(entry)
    }
  }

  optimize(image: IImageFile, options: IOptimizeOptions): Promise<IImageFile> {
    return new Promise((resolve, reject) => {
      const id = String(++this.idCounter)
      this.queue.push({ id, image, options, resolve, reject })
      this.dispatch()
    })
  }

  private dispatch() {
    while (this.queue.length > 0) {
      const freeWorker = this.workers.find((w) => !w.busy)
      if (!freeWorker) break

      const job = this.queue.shift()!
      freeWorker.busy = true
      this.pending.set(job.id, { resolve: job.resolve, reject: job.reject })
      freeWorker.worker.postMessage({ id: job.id, image: job.image, options: job.options })
    }
  }

  terminate() {
    for (const entry of this.workers) {
      entry.worker.terminate()
    }
    this.workers = []
  }
}

export default new OptimizeWorkerPool()
