import { parentPort } from 'worker_threads'
import optimize from './optimize'
import { IImageFile, IOptimizeOptions } from '../common/types'

interface WorkerMessage {
  id: string
  image: IImageFile
  options: IOptimizeOptions
}

interface WorkerResponse {
  id: string
  result?: IImageFile
  error?: string
}

if (parentPort) {
  parentPort.on('message', async (msg: WorkerMessage) => {
    try {
      const result = await optimize(msg.image, msg.options)
      const response: WorkerResponse = { id: msg.id, result }
      parentPort!.postMessage(response)
    } catch (err: any) {
      const response: WorkerResponse = { id: msg.id, error: err?.message || String(err) }
      parentPort!.postMessage(response)
    }
  })
}
