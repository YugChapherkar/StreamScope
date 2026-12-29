/** StreamScope v1. Public contract only. Implement it in the SDK package. */
export type Format = 'hls' | 'dash' | 'mp4' | 'mkv'
export type Mode = Format | 'auto'
export type Source =
  | { url: string; format?: Mode; file?: never }
  | { file: File; format?: 'auto' | 'mp4' | 'mkv'; url?: never }
export type State = 'idle' | 'loading' | 'ready' | 'playing' | 'buffering'
  | 'seeking' | 'paused' | 'ended' | 'error' | 'destroyed'
export type ProblemCode = 'INVALID_SOURCE' | 'FORMAT_REQUIRED' | 'HTTP_ERROR'
  | 'NETWORK_OR_CORS' | 'MANIFEST_INVALID' | 'SOURCE_UNSUPPORTED' | 'DECODE_FAILED'
  | 'AUDIO_UNSUPPORTED' | 'NO_AUDIO_TRACK' | 'SUBTITLE_INVALID' | 'PROTECTED_CONTENT'
  | 'GESTURE_REQUIRED' | 'TIMEOUT' | 'FEATURE_UNAVAILABLE' | 'CANCELLED'
  | 'DESTROYED' | 'INTERNAL'
export interface Problem {
  code: ProblemCode
  message: string
  fatal: boolean
  retryable: boolean
  httpStatus: number | null
}
export interface Rendition {
  id: string
  width: number | null
  height: number | null
  declaredBps: number | null
  codec: string | null
}
export interface Track { id: string; label: string; language: string | null }
export interface Snapshot {
  sessionId: string
  elapsedMs: number
  state: State
  format: Format | null
  engine: 'hls.js' | 'dash.js' | 'native' | null
  engineVersion: string | null
  kind: 'live' | 'vod' | 'unknown'
  positionSec: number | null
  durationSec: number | null
  width: number | null
  height: number | null
  requestedQuality: string | null // 'auto' or stable ID, null if no selector
  activeId: string | null
  declaredBps: number | null
  received10sBps: number | null
  estimatedBps: number | null
  segmentSec: number | null
  bufferSec: number | null
  liveEdgeDistanceSec: number | null
  droppedFrames: number | null
  totalFrames: number | null
  firstFrameMs: number | null
  firstFrameMethod: 'frame-callback' | 'playing-proxy' | null
  stalls: number
  stallMs: number
}
export interface EventMap {
  state: { state: State }
  ready: { format: Format }
  firstframe: { ms: number; method: 'frame-callback' | 'playing-proxy' }
  quality: { requested: string | null; active: string | null }
  tracks: { audio: Track[]; captions: Track[]; renditions: Rendition[] }
  stats: Snapshot
  warning: Problem
  error: Problem
  ended: Record<string, never>
}
export type PlayerEvent<K extends keyof EventMap> = {
  type: K; sessionId: string; elapsedMs: number; data: EventMap[K]
}
export interface PlayerOptions {
  controls?: boolean
  muted?: boolean
  stats?: boolean
}
export interface Player {
  load(source: Source, options?: { play?: boolean }): Promise<void>
  play(): Promise<void>
  pause(): void
  seek(seconds: number): void
  goLive(): void
  setVolume(value: number): void
  setMuted(value: boolean): void
  setRate(value: number): void
  setQuality(id: string): Promise<void>
  setAudio(id: string): Promise<void>
  addSubtitles(file: File): Promise<string>
  setCaptions(id: string | null): void
  getRenditions(): Rendition[]
  getTracks(): { audio: Track[]; captions: Track[] }
  getStats(): Snapshot | null
  on<K extends keyof EventMap>(type: K, handler: (event: PlayerEvent<K>) => void): () => void
  destroy(): void
}
export declare function createPlayer(mount: HTMLElement, options?: PlayerOptions): Player
