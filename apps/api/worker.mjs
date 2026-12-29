import { parentPort, workerData } from 'node:worker_threads'
import { inspect } from './parser.mjs'
try {
  parentPort.postMessage(inspect(workerData))
} catch (e) {
  parentPort.postMessage({ code: e.message === 'LIMIT_EXCEEDED' ? e.message : 'MANIFEST_INVALID' })
}
