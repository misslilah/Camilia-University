"use client"

import { useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from "react"
import { Pause, Play, Volume2, VolumeX } from "lucide-react"
import { chosenQuality, fitFrame, qualitySteps, rememberQuality, storedQuality, type VideoQuality } from "@/lib/video-quality"
import { cn } from "@/lib/utils"

function blockSave(event: { preventDefault: () => void }) {
  event.preventDefault()
}

function clock(seconds: number) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  const mm = hours > 0 ? String(minutes).padStart(2, "0") : String(minutes)
  const ss = String(secs).padStart(2, "0")
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
}

function boxStyle(width: number, height: number): CSSProperties {
  const ratio = width / height
  return {
    width: `min(${width}px, 96vw, calc(70vh * ${ratio.toFixed(6)}))`,
    aspectRatio: `${width} / ${height}`,
  }
}

export function StudentVideo({
  src,
  videoId,
  label,
  onError,
}: {
  src: string
  videoId: string
  label: string
  onError?: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [source, setSource] = useState<{ width: number; height: number } | null>(null)
  const [saved, setSaved] = useState<VideoQuality | null>(() => storedQuality(videoId))
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    setSource(null)
    setSaved(storedQuality(videoId))
  }, [src, videoId])

  const steps = source ? qualitySteps(source.height) : []
  const selected = chosenQuality(steps, saved)
  const frame = source ? (selected ? fitFrame(source.width, source.height, selected) : { width: source.width, height: source.height }) : null
  const direct = !selected || selected === steps[steps.length - 1]
  const frameWidth = frame?.width ?? 0
  const frameHeight = frame?.height ?? 0

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const sync = () => {
      setPlaying(!video.paused && !video.ended)
      setTime(video.currentTime || 0)
      setDuration(Number.isFinite(video.duration) ? video.duration : 0)
      setVolume(video.volume)
      setMuted(video.muted)
    }
    sync()
    const events = ["play", "pause", "timeupdate", "durationchange", "volumechange", "ended"] as const
    for (const name of events) video.addEventListener(name, sync)
    return () => {
      for (const name of events) video.removeEventListener(name, sync)
    }
  }, [src])

  useEffect(() => {
    if (!frameWidth || !frameHeight || direct) return
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    const context = canvas.getContext("2d")
    if (!context) return
    let frameId = 0
    const paint = () => {
      if (canvas.width !== frameWidth) canvas.width = frameWidth
      if (canvas.height !== frameHeight) canvas.height = frameHeight
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = "high"
      if (video.readyState >= 2) context.drawImage(video, 0, 0, frameWidth, frameHeight)
      frameId = requestAnimationFrame(paint)
    }
    frameId = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(frameId)
  }, [direct, frameWidth, frameHeight])

  const onMetadata = (event: SyntheticEvent<HTMLVideoElement>) => {
    const video = event.currentTarget
    if (video.videoWidth > 0 && video.videoHeight > 0) setSource({ width: video.videoWidth, height: video.videoHeight })
  }

  const pick = (quality: VideoQuality) => {
    setSaved(quality)
    rememberQuality(videoId, quality)
  }

  return (
    <div className="mx-auto w-fit max-w-[96vw]" data-quality={selected ?? undefined} data-frame-width={frame?.width} data-frame-height={frame?.height}>
      <div
        className="relative mx-auto bg-black"
        style={frame ? boxStyle(frame.width, frame.height) : { width: "min(960px, 96vw)", aspectRatio: "16 / 9" }}
        onContextMenu={blockSave}
      >
        <video
          ref={videoRef}
          src={src}
          controls={Boolean(source && direct)}
          controlsList="nodownload"
          disablePictureInPicture
          playsInline
          autoPlay
          preload="auto"
          aria-label={label}
          aria-hidden={source && !direct ? true : undefined}
          onLoadedMetadata={onMetadata}
          onLoadedData={onMetadata}
          onError={onError}
          onContextMenu={blockSave}
          onDragStart={blockSave}
          className={cn("bg-black object-contain", source && direct ? "h-full w-full" : "pointer-events-none absolute inset-0 h-full w-full opacity-0")}
        />
        {source && frame && !direct && (
          <canvas
            ref={canvasRef}
            width={frame.width}
            height={frame.height}
            aria-label={label}
            onContextMenu={blockSave}
            onDragStart={blockSave}
            className="absolute inset-0 h-full w-full bg-black object-contain"
          />
        )}
        {!source && <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">Opening…</div>}
      </div>
      {selected != null && frame && (
        <div className="flex items-center gap-2 bg-[#120c10] px-3 py-2">
          {!direct && (
            <>
              <button
                type="button"
                aria-label={playing ? "Pause" : "Play"}
                onClick={() => {
                  const video = videoRef.current
                  if (!video) return
                  if (video.paused) void video.play().catch(() => undefined)
                  else video.pause()
                }}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-black"
              >
                {playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />}
              </button>
              <input
                type="range"
                aria-label="Seek"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(time, duration || 0)}
                onChange={(event) => {
                  const video = videoRef.current
                  if (!video) return
                  video.currentTime = Number(event.target.value)
                }}
                className="h-1 min-w-0 flex-1 accent-white"
              />
              <span className="shrink-0 text-[11px] font-medium text-white/80 tabular-nums">
                {clock(time)} / {clock(duration)}
              </span>
              <button
                type="button"
                aria-label={muted || volume === 0 ? "Unmute" : "Mute"}
                onClick={() => {
                  const video = videoRef.current
                  if (!video) return
                  video.muted = !video.muted
                }}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white hover:bg-white/10"
              >
                {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </>
          )}
          <label className="ml-auto flex shrink-0 items-center gap-2 text-[12px] font-semibold text-white">
            Quality
            <select
              aria-label="Quality"
              value={selected}
              onChange={(event) => pick(Number(event.target.value) as VideoQuality)}
              className="h-8 rounded-full bg-white px-3 text-[12px] font-semibold text-[#5c2144] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              {steps.map((step) => (
                <option key={step} value={step}>
                  {step}p
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  )
}
