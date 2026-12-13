"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { Play, Trash2, Upload, X } from "lucide-react"
import { clearLibraryError, deleteMedia, disconnectPatreon, refreshMembership, saveMediaInstructions, uploadFiles, useLibrary, type LibraryItem, type MediaKind } from "@/lib/patreon"
import { instructionsForUpload, parseInstructions, type InstructionDraft } from "@/lib/patreon-instructions"
import { InstructionEditor, PostInstructionList, UploadInstructionFields } from "@/components/experience/PatreonTasks"
import { holdStage } from "@/lib/stage"
import { arrangeLibrary, tierChoices, tierOptionLabel, upgradeChoices, vanityFromPage, viewAsTier, type LibrarySort } from "@/lib/patreon-access"
import { previewTierId, setPreviewTier, subscribePreview } from "@/lib/tier-view"
import { cn } from "@/lib/utils"

export function PatreonMark({ className }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <text
        x="12"
        y="12.5"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fontSize="15"
        fontWeight="700"
      >
        P
      </text>
    </svg>
  )
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.round(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  const mm = hours > 0 ? String(minutes).padStart(2, "0") : String(minutes)
  const ss = String(secs).padStart(2, "0")
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
}

function formatDate(ms: number) {
  return new Date(ms).toLocaleString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function emptyCopy(admin: boolean, tab: MediaKind, busy: boolean, tierTitle: string | null) {
  if (busy) return "Saving the file."
  if (tierTitle) return `Nothing in ${tierTitle} for this tab.`
  if (admin) {
    return tab === "audio"
      ? "No audio is in the library yet. Upload a file and assign a tier."
      : "No video is in the library yet. Upload a file and assign a tier."
  }
  return "Nothing to play in this tab yet."
}

function PlayButton({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Play ${name}`}
      className="group mt-2 flex w-full items-center gap-3 rounded-[12px] bg-[#1a1020] px-3 py-2.5 text-left text-white transition-transform duration-200 hover:scale-[1.015] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-[#c2185b] transition-transform duration-200 group-hover:scale-110">
        <Play className="ml-0.5 h-4 w-4 fill-current" />
      </span>
      <span className="text-sm font-semibold">Play</span>
    </button>
  )
}

function VideoPlayer({ item, onClose }: { item: LibraryItem; onClose: () => void }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [settled, setSettled] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches)

  useEffect(() => {
    holdStage(true)
    return () => holdStage(false)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  useEffect(() => {
    if (!item.url) return
    let cancel = false
    const play = item.url.includes("?") ? `${item.url}&play=1` : `${item.url}?play=1`
    fetch(play, { credentials: "same-origin", cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        if (cancel) return
        const url = body && typeof body === "object" && "url" in body && typeof body.url === "string" ? body.url : ""
        if (url) setSrc(url)
        else setSrc(item.url)
      })
      .catch(() => {
        if (!cancel) setSrc(item.url)
      })
    return () => {
      cancel = true
    }
  }, [item.url])

  useEffect(() => {
    if (settled) return
    const timer = window.setTimeout(() => setSettled(true), 400)
    return () => window.clearTimeout(timer)
  }, [settled])

  if (typeof document === "undefined") return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-3 sm:p-6"
      onClick={onClose}
    >
      <div className={cn("w-[min(1100px,96vw)]", settled ? "" : "video-zoom")} onAnimationEnd={() => setSettled(true)} onClick={(event) => event.stopPropagation()}>
        <div className="overflow-hidden rounded-xl bg-black shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
          {settled && src ? (
            <video
              key={src}
              controls
              autoPlay
              playsInline
              preload="auto"
              src={src}
              aria-label={item.name}
              onError={() => setFailed(true)}
              className="max-h-[82vh] w-full bg-black"
            />
          ) : (
            <div className="flex aspect-video w-full items-center justify-center bg-black text-sm text-white/70">
              {failed ? "This video could not be opened." : "Opening…"}
            </div>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 text-white">
          <p className="truncate text-sm font-medium">{item.name}</p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-white/15 px-3 text-[12px] font-semibold hover:bg-white/25"
          >
            <X className="h-3.5 w-3.5" />
            Close
          </button>
        </div>
        {failed && settled && <p className="mt-2 text-sm text-[#ffd0d0]">This video could not be opened.</p>}
      </div>
    </div>,
    document.body,
  )
}

export function Patreon({ name = "" }: { name?: string }) {
  const library = useLibrary()
  const [tab, setTab] = useState<MediaKind>("video")
  const [busy, setBusy] = useState(false)
  const [drafts, setDrafts] = useState<InstructionDraft[]>([])
  const [formError, setFormError] = useState("")
  const [tierId, setTierId] = useState("")
  const [playing, setPlaying] = useState<string | null>(null)
  const [tierFilter, setTierFilter] = useState<string | null>(null)
  const [sort, setSort] = useState<LibrarySort>("tier-up")
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const previewId = useSyncExternalStore(subscribePreview, previewTierId, () => null)
  const knownTiers = library.tiers ?? []
  const preview = library.admin ? knownTiers.find((tier) => tier.id === previewId) ?? null : null
  const viewed = preview ? library.items.map((item) => viewAsTier(item, preview)) : library.items
  const tabItems = viewed.filter((item) => item.kind === tab)
  const choices = tierChoices(tabItems)
  const activeFilter = choices.some((tier) => tier.title === tierFilter) ? tierFilter : null
  const listed = arrangeLibrary(tabItems, sort, activeFilter)
  const film = viewed.find((item) => item.id === playing && item.kind === "video" && item.url && !item.locked) ?? null
  const selectedTier = knownTiers.find((tier) => tier.id === tierId) ?? null
  const entitled = preview ? [{ id: preview.id, title: preview.title, amountCents: preview.amountCents }] : (library.entitled ?? [])
  const offers = upgradeChoices(knownTiers, entitled, vanityFromPage(library.page))
  const atTop = entitled.length > 0 && knownTiers.length > 0 && offers.length === 0
  const upgradeLabel = !library.connected ? "Join on Patreon" : entitled.length > 0 ? "Upgrade tier" : "Choose a tier"

  const choose = (next: MediaKind) => {
    if (next === tab) return
    clearLibraryError()
    setPlaying(null)
    setTab(next)
  }

  const readyDrafts = instructionsForUpload(drafts)
  const draftProblem = readyDrafts.ok ? "" : readyDrafts.error

  const onFiles = async (files: File[]) => {
    if (!library.ready || files.length === 0) return
    if (!readyDrafts.ok) {
      setFormError(readyDrafts.error)
      return
    }
    setFormError("")
    setBusy(true)
    try {
      const error = await uploadFiles(tab, files, tierId, readyDrafts.instructions)
      if (!error) setDrafts([])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#ee4f96] text-[#5c2144]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-4 pb-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-[28px] leading-none font-bold tracking-tight text-white">Patreon</p>
          {!library.ready ? null : !library.configured ? (
            <div className="flex flex-col items-start gap-1">
              <button
                type="button"
                disabled
                aria-describedby="patreon-unconfigured"
                className="inline-flex h-8 cursor-not-allowed items-center rounded-full bg-white/75 px-4 text-[13px] font-semibold text-[#7a2450]"
              >
                Connect with Patreon
              </button>
              <p id="patreon-unconfigured" className="text-[12px] font-medium text-white">
                Patreon is not configured yet.
              </p>
            </div>
          ) : library.connected ? (
            <div className="flex flex-wrap items-center gap-2">
              {library.admin && !preview && <span className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#c2185b]">Creator</span>}
              {preview && <span className="rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#7a2450]">Viewing as {preview.title}</span>}
              {library.tierTitle && !preview && (
                <span className="rounded-full bg-white/85 px-3 py-1 text-[12px] font-semibold text-[#7a2450]">Tier: {library.tierTitle}</span>
              )}
              {library.ready && library.configured && !(library.admin && !preview) && !atTop && (offers.length > 0 || library.page) && (
                <button
                  type="button"
                  aria-expanded={offers.length > 0 ? upgradeOpen : undefined}
                  onClick={() => {
                    if (offers.length > 0) {
                      setUpgradeOpen((open) => !open)
                      return
                    }
                    if (library.page) window.open(library.page, "_blank", "noopener,noreferrer")
                  }}
                  className="inline-flex h-8 items-center rounded-full bg-white px-3 text-[12px] font-semibold text-[#c2185b] hover:bg-[#fff4f8] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                >
                  {preview ? `Upgrade from ${preview.title}` : upgradeLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => void disconnectPatreon()}
                className="text-[12px] font-semibold text-white underline decoration-white/70 underline-offset-2"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/api/patreon/login"
                className="inline-flex h-8 items-center rounded-full bg-white px-4 text-[13px] font-semibold text-[#c2185b] hover:bg-[#fff4f8] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
              >
                Connect with Patreon
              </a>
              {library.page && (
                <a
                  href={library.page}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center rounded-full bg-white/85 px-3 text-[12px] font-semibold text-[#7a2450] hover:bg-white"
                >
                  Join on Patreon
                </a>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Patreon library" className="flex items-center gap-2">
            {(["video", "audio"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                role="tab"
                aria-selected={tab === kind}
                onClick={() => choose(kind)}
                className={cn(
                  "h-8 rounded-full px-4 text-[13px] font-semibold focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none",
                  tab === kind ? "bg-white text-[#c2185b]" : "bg-white/75 text-[#7a2450] hover:bg-white",
                )}
              >
                {kind === "audio" ? "Audio" : "Video"}
              </button>
            ))}
          </div>
        </div>
      </div>
      {library.admin && !preview && (
        <div className="flex shrink-0 flex-col gap-2 px-5 pb-3">
          <div className="flex flex-wrap items-center gap-2">
          {knownTiers.length > 0 ? (
            <>
              <select
                aria-label="Tier that can play this file"
                value={selectedTier ? selectedTier.id : ""}
                onChange={(event) => setTierId(event.target.value)}
                className="h-8 max-w-full rounded-full bg-white px-3 text-[13px] font-semibold text-[#5c2144] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
              >
                <option value="">Choose a tier</option>
                {knownTiers.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tierOptionLabel(tier)}
                  </option>
                ))}
              </select>
              <label
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#c72d6e] px-4 text-[13px] font-semibold text-white hover:bg-[#b02562]",
                  (!library.ready || busy || !selectedTier || draftProblem) && "pointer-events-none opacity-60",
                )}
              >
                <Upload className="h-3.5 w-3.5" />
                {library.progress ?? (busy ? "Saving…" : tab === "audio" ? "Upload audio" : "Upload video")}
                <input
                  key={tab}
                  type="file"
                  accept={tab === "audio" ? "audio/*" : "video/*"}
                  multiple
                  disabled={!library.ready || busy || !selectedTier || Boolean(draftProblem)}
                  className="sr-only"
                  onChange={(event) => {
                    const input = event.currentTarget
                    const files = input.files ? [...input.files] : []
                    input.value = ""
                    void onFiles(files)
                  }}
                />
              </label>
              <span className="text-[12px] font-medium text-white/90">2 GB max. This tier and any higher tier can play it.</span>
            </>
          ) : (
            <p className="text-[12px] font-medium text-white">
              {library.tiers
                ? "This campaign has no tiers yet. Add one on Patreon, then connect again."
                : "Disconnect, then connect again to load your tiers."}
            </p>
          )}
          </div>
          {knownTiers.length > 0 && (
            <UploadInstructionFields
              drafts={drafts}
              disabled={!library.ready || busy}
              onChange={(next) => {
                setDrafts(next)
                setFormError("")
              }}
            />
          )}
          {(formError || draftProblem) && (
            <p role="alert" className="rounded-[16px] bg-[#fff0f5] px-3 py-2 text-[12px] text-[#8d2b2b]">
              {formError || draftProblem}
            </p>
          )}
        </div>
      )}

      {library.error && (
        <p role="alert" className="mx-5 mb-3 rounded-[16px] bg-[#fff0f5] px-4 py-2 text-sm text-[#8d2b2b]">
          {library.error}
        </p>
      )}
      {upgradeOpen && offers.length > 0 && !(library.admin && !preview) && (
        <div className="mx-5 mb-3 rounded-[16px] bg-white px-4 py-3 text-sm text-[#5c2144]">
          <p>Patreon takes the payment in a new tab. Come back and refresh the membership to unlock the new files.</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {offers.map((offer) => (
              <li key={offer.id}>
                <a
                  href={offer.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-xl bg-[#fff4f8] px-3 py-2 font-semibold hover:bg-[#ffe0ec]"
                >
                  <span>{offer.title}</span>
                  <span>{offer.amountCents == null ? "" : (offer.amountCents / 100).toFixed(2)}</span>
                </a>
              </li>
            ))}
          </ul>
          {library.connected && !preview && (
            <button
              type="button"
              disabled={refreshing}
              onClick={() => {
                setRefreshing(true)
                void refreshMembership().finally(() => setRefreshing(false))
              }}
              className="mt-2 text-[12px] font-semibold underline underline-offset-2 disabled:opacity-50"
            >
              {refreshing ? "Refreshing…" : "Refresh membership"}
            </button>
          )}
        </div>
      )}
      {preview && (
        <div className="mx-5 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[16px] bg-white px-4 py-2 text-sm text-[#5c2144]">
          <p>This is what {preview.title} can play. Files above that tier stay locked.</p>
          <button type="button" onClick={() => setPreviewTier(null)} className="font-semibold underline underline-offset-2">
            Back to creator
          </button>
        </div>
      )}
      {library.notice && (
        <p role="status" className="mx-5 mb-3 rounded-[16px] bg-white/85 px-4 py-2 text-sm text-[#5c2144]">
          {library.notice}
        </p>
      )}

      <div role="tabpanel" aria-label={tab === "audio" ? "Audio" : "Video"} className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        {library.ready && choices.length > 0 && (
          <div className="mb-3 flex flex-col gap-2">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                aria-pressed={activeFilter == null}
                onClick={() => setTierFilter(null)}
                className={cn(
                  "h-8 shrink-0 rounded-full px-3 text-[12px] font-semibold",
                  activeFilter == null ? "bg-white text-[#c2185b]" : "bg-white/75 text-[#7a2450]",
                )}
              >
                All tiers
              </button>
              {choices.map((tier) => (
                <button
                  key={tier.title}
                  type="button"
                  aria-pressed={activeFilter === tier.title}
                  onClick={() => setTierFilter(tier.title)}
                  className={cn(
                    "h-8 shrink-0 rounded-full px-3 text-[12px] font-semibold",
                    activeFilter === tier.title ? "bg-white text-[#c2185b]" : "bg-white/75 text-[#7a2450]",
                  )}
                >
                  {tier.title}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-[12px] font-semibold text-white">
              Sort
              <select
                aria-label="Sort the library"
                value={sort}
                onChange={(event) => setSort(event.target.value as LibrarySort)}
                className="h-8 rounded-full bg-white px-3 text-[12px] font-semibold text-[#5c2144] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
              >
                <option value="tier-up">Tier, low to high</option>
                <option value="tier-down">Tier, high to low</option>
                <option value="newest">Newest</option>
              </select>
            </label>
          </div>
        )}
        <div className="rounded-[22px] bg-[#ffc6df] p-3 shadow-[0_10px_28px_rgba(170,40,90,0.16)]">
          {!library.ready ? (
            <p className="px-3 py-8 text-center text-sm text-[#5c2144]/70">Opening the library…</p>
          ) : listed.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm leading-relaxed text-[#5c2144]/80">{emptyCopy(library.admin && !preview, tab, busy, activeFilter)}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {listed.map((item) => (
                <li key={item.id} className="rounded-[16px] bg-[#fff4f8] px-3.5 py-3">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="truncate text-[15px] font-semibold text-[#5a1840]" title={item.name}>
                          {item.name}
                        </p>
                        {item.duration != null && <span className="shrink-0 text-sm text-[#8a3a60]">{formatDuration(item.duration)}</span>}
                      </div>
                      <p className="mt-0.5 text-xs text-[#8a3a60]">
                        <span className="font-semibold text-[#7a2450]">{item.tierTitle}</span>
                        {item.sample && <span> · Sample</span>}
                        <span> · {formatSize(item.size)}</span>
                        <span> · {formatDate(item.addedAt)}</span>
                      </p>
                    </div>
                    {library.admin && !preview && !item.sample && (
                      <button
                        type="button"
                        aria-label={`Delete ${item.name}`}
                        onClick={() => void deleteMedia(item.id)}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-white px-3 text-[12px] font-semibold text-[#c2185b] hover:bg-[#ffe0ec] focus-visible:ring-2 focus-visible:ring-[#c2185b] focus-visible:outline-none"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                  {item.locked ? (
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="text-sm text-[#8a3a60]">
                        {item.sample
                          ? "Locked sample. A subscriber who is not entitled to this tier sees the row this way."
                          : `Locked. Your membership does not include the ${item.tierTitle} tier.`}
                      </p>
                      {!item.sample &&
                        offers
                          .filter((offer) => offer.title === item.tierTitle)
                          .map((offer) => (
                            <a
                              key={offer.id}
                              href={offer.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-semibold text-[#c2185b] underline underline-offset-2"
                            >
                              Upgrade to {item.tierTitle}
                            </a>
                          ))}
                    </div>
                  ) : item.url && item.kind === "audio" ? (
                    <audio controls preload="metadata" src={item.url} aria-label={item.name} className="mt-3 h-10 w-full" />
                  ) : item.url ? (
                    <PlayButton name={item.name} onOpen={() => setPlaying(item.id)} />
                  ) : (
                    <p className="mt-2 text-sm text-[#8a3a60]">
                      {item.sample ? "Sample. Nothing plays until the creator uploads a real file." : "This file is not available on this computer."}
                    </p>
                  )}
                  {!item.locked && parseInstructions(item.instructions).length > 0 && (
                    <PostInstructionList postId={item.id} instructions={parseInstructions(item.instructions)} student={name} />
                  )}
                  {library.admin && !preview && !item.sample && (
                    <InstructionEditor
                      instructions={parseInstructions(item.instructions)}
                      disabled={busy}
                      onSave={(instructions) => saveMediaInstructions(item.id, instructions)}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {film && <VideoPlayer item={film} onClose={() => setPlaying(null)} />}
    </div>
  )
}
