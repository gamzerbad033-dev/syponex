'use client'
import { useState } from 'react'
import { Copy } from 'lucide-react'

export function InviteLink({code}:{code:string}) {
  const [state, setState] = useState<'ready'|'copied'|'manual'>('ready')
  const url = 'https://syponex.com.ng/register?ref='+encodeURIComponent(code)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setState('copied')
    } catch {
      setState('manual')
    }
  }
  return <div className="flex flex-wrap items-center gap-3">
    <strong className="rounded-lg bg-accent px-3 py-2 font-mono tracking-wide">{code}</strong>
    <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium">
      <Copy size={15}/>Copy invite link
    </button>
    <span role="status" className="text-sm">{state==='copied' && 'Link copied'}</span>
    {state==='manual' && <input aria-label="Select and copy invitation link" readOnly value={url} onFocus={e=>e.target.select()} className="w-full rounded-lg border p-2"/>}
  </div>
}
