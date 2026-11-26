"use client"

import { useEffect, useState, type FormEvent } from "react"
import { addTodo, ensureVisitTask, loadTodos, subscribeNotes, toggleTodo, type TodoItem } from "@/lib/notes"

export function Notes({ name }: { name: string }) {
  const who = name.trim() || "Student"
  const [items, setItems] = useState<TodoItem[]>([])
  const [draft, setDraft] = useState("")

  useEffect(() => {
    const refresh = () => setItems(loadTodos(who))
    const stop = subscribeNotes(refresh)
    setItems(ensureVisitTask(who))
    return stop
  }, [who])

  function add(event: FormEvent) {
    event.preventDefault()
    setItems(addTodo(who, draft))
    setDraft("")
  }

  return (
    <div data-notes="list" className="flex h-full min-h-0 flex-col bg-[#f6f1e6] text-[#2a1c14]">
      <div className="border-b border-[#e7d3b0] px-5 py-4">
        <p className="text-[10px] tracking-[0.32em] text-[#8a6238] uppercase">Notes</p>
        <h2 className="mt-2 font-serif text-3xl">To do</h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[#4a3424]">What the desk expects of you, and what you set down yourself.</p>
      </div>
      <ul className="min-h-0 flex-1 overflow-auto" aria-label="To do">
        {items.length === 0 ? (
          <li className="px-5 py-8 text-center text-sm text-[#8a6238]">Nothing is waiting on this desk.</li>
        ) : (
          items.map((item) => (
            <li key={item.id} className="border-b border-[#e7d3b0]/80" data-todo={item.text} data-todo-done={item.done ? "true" : "false"}>
              <label className="flex cursor-pointer items-start gap-3 px-5 py-3 hover:bg-white/70">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => setItems(toggleTodo(who, item.id))}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#6d2c3a]"
                  aria-label={item.done ? `Mark ${item.text} not done` : `Mark ${item.text} done`}
                />
                <span className={item.done ? "text-sm leading-6 text-[#8a6238] line-through" : "text-sm leading-6"}>{item.text}</span>
              </label>
            </li>
          ))
        )}
      </ul>
      <form onSubmit={add} className="border-t border-[#e7d3b0] bg-[#fffaf1] px-4 py-3">
        <label htmlFor="note-draft" className="mb-2 block text-[10px] tracking-[0.22em] text-[#8a6238] uppercase">
          Add a line
        </label>
        <div className="flex gap-2">
          <input
            id="note-draft"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={240}
            placeholder="Something to do"
            className="h-11 min-w-0 flex-1 rounded-2xl border border-[#e7d3b0] bg-white px-3 text-sm outline-none placeholder:text-[#2a1c14]/35"
          />
          <button type="submit" className="inline-flex h-11 shrink-0 items-center rounded-full bg-[#6d2c3a] px-4 text-sm text-[#f6f1e6] hover:bg-[#582430]">
            Add
          </button>
        </div>
      </form>
    </div>
  )
}
