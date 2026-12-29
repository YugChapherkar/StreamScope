export function yugBuffer(r: TimeRanges, t: number) {
  for (let i = 0; i < r.length; i++) if (r.start(i) <= t && r.end(i) > t) return r.end(i) - t
  return 0
}
export class PhxRate {
  entries: [number, number][] = []
  known = false
  add(t: number, bytes: number) {
    if (bytes > 0) {
      this.entries.push([t, bytes])
      this.known = true
    }
  }
  read(t: number) {
    this.entries = this.entries.filter(([at]) => at > t - 10000)
    return this.known && t > 0 && (this.entries.length || t >= 10000)
      ? this.entries.reduce((s, [, n]) => s + n * 8000, 0) / Math.min(10000, t)
      : null
  }
}
export class YugStalls {
  start: number | null = null
  count = 0
  ms = 0
  wait(t: number) {
    this.start ??= t
  }
  read(t: number) {
    let d = this.start === null ? 0 : t - this.start
    return { stalls: this.count + Number(d >= 250), stallMs: this.ms + (d >= 250 ? d : 0) }
  }
  end(t: number) {
    let v = this.read(t)
    this.count = v.stalls
    this.ms = v.stallMs
    this.start = null
  }
}
