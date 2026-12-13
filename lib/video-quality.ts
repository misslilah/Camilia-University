export const VIDEO_QUALITIES = [480, 720, 1080] as const

export type VideoQuality = (typeof VIDEO_QUALITIES)[number]

const BOX: Record<VideoQuality, { width: number; height: number }> = {
  480: { width: 854, height: 480 },
  720: { width: 1280, height: 720 },
  1080: { width: 1920, height: 1080 },
}

const STORAGE_PREFIX = "camilia-video-quality:"

export function qualitySteps(sourceHeight: number): VideoQuality[] {
  if (!Number.isFinite(sourceHeight) || sourceHeight <= 0) return []
  return VIDEO_QUALITIES.filter((step) => sourceHeight >= step)
}

export function fitFrame(sourceWidth: number, sourceHeight: number, quality: VideoQuality) {
  const box = BOX[quality]
  const width = Number.isFinite(sourceWidth) ? sourceWidth : 0
  const height = Number.isFinite(sourceHeight) ? sourceHeight : 0
  if (width <= 0 || height <= 0) return { width: box.width, height: box.height }
  const scale = Math.min(box.width / width, box.height / height, 1)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export function chosenQuality(steps: VideoQuality[], saved: VideoQuality | null): VideoQuality | null {
  if (steps.length === 0) return null
  if (saved != null && steps.includes(saved)) return saved
  return steps[steps.length - 1] ?? null
}

export function storedQuality(videoId: string): VideoQuality | null {
  if (typeof sessionStorage === "undefined") return null
  try {
    const value = sessionStorage.getItem(`${STORAGE_PREFIX}${videoId}`)
    if (value === "480" || value === "720" || value === "1080") return Number(value) as VideoQuality
  } catch {
    // Private mode can block session storage. Playback still starts at the best step.
  }
  return null
}

export function rememberQuality(videoId: string, quality: VideoQuality) {
  if (typeof sessionStorage === "undefined") return
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${videoId}`, String(quality))
  } catch {
    // The choice still applies until this player closes.
  }
}
