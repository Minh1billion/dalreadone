import { useState } from 'react'
import { useLLMStats } from '../../hooks/useLlmStats'
import type { ChainStats } from '../../api/llmStats'

const CHAIN_LABELS: Record<string, string> = {
  eda:        'EDA',
  review:     'Review',
  preprocess: 'Preprocess',
  unknown:    'Other',
}

const CHAIN_COLORS: Record<string, string> = {
  eda:        'bg-blue-400',
  review:     'bg-violet-400',
  preprocess: 'bg-amber-400',
  unknown:    'bg-gray-300',
}

const CHAIN_TEXT: Record<string, string> = {
  eda:        'text-blue-700',
  review:     'text-violet-700',
  preprocess: 'text-amber-700',
  unknown:    'text-gray-500',
}

function fmt(n: number, decimals = 0) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}k`
  return n.toFixed(decimals)
}

function fmtCost(usd: number) {
  if (usd === 0)     return '$0.00'
  if (usd < 0.0001)  return '<$0.0001'
  if (usd < 0.01)    return `$${usd.toFixed(4)}`
  return `$${usd.toFixed(4)}`
}

function fmtModel(model: string) {
  // shorten e.g. "llama-3.3-70b-versatile" → "Llama 3.3 70B"
  return model
    .replace('llama-3.3-',  'Llama 3.3 ')
    .replace('llama-3.1-',  'Llama 3.1 ')
    .replace('llama3-',     'Llama 3 ')
    .replace('-versatile',  '')
    .replace('-instant',    ' (fast)')
    .replace('-8192',       '')
    .replace('-32768',      '')
    .replace('mixtral-',    'Mixtral ')
    .replace('gemma2-',     'Gemma 2 ')
    .replace('8x7b',        '8×7B')
    .trim()
}

function ChainRow({ name, s }: { name: string; s: ChainStats }) {
  const label   = CHAIN_LABELS[name]  ?? name
  const dotCls  = CHAIN_COLORS[name]  ?? 'bg-gray-300'
  const textCls = CHAIN_TEXT[name]    ?? 'text-gray-600'

  return (
    <div className='flex items-center gap-3 py-1.5 border-b border-gray-50 last:border-0'>
      {/* chain dot + label */}
      <div className='flex items-center gap-1.5 w-24 shrink-0'>
        <span className={`w-2 h-2 rounded-full shrink-0 ${dotCls}`} />
        <span className={`text-xs font-medium ${textCls}`}>{label}</span>
      </div>

      {/* model */}
      <span className='text-[10px] text-gray-400 w-28 shrink-0 truncate' title={s.model}>
        {fmtModel(s.model)}
      </span>

      {/* tokens */}
      <div className='flex gap-1 items-baseline grow'>
        <span className='text-xs tabular-nums text-gray-700'>{fmt(s.total_tokens)}</span>
        <span className='text-[9px] text-gray-400'>tok</span>
        <span className='text-[9px] text-gray-300 mx-0.5'>·</span>
        <span className='text-[9px] text-gray-400'>{fmt(s.prompt_tokens)}↑ {fmt(s.compl_tokens)}↓</span>
      </div>

      {/* cost */}
      <span className='text-xs tabular-nums font-medium text-gray-700 shrink-0'>
        {fmtCost(s.cost_usd)}
      </span>

      {/* latency */}
      <span className='text-[10px] text-gray-400 shrink-0 w-14 text-right'>
        {s.avg_latency_ms > 0 ? `${(s.avg_latency_ms / 1000).toFixed(1)}s avg` : '—'}
      </span>
    </div>
  )
}

function MiniBar({ chains, total }: { chains: Record<string, { total_tokens: number }>; total: number }) {
  if (total === 0) return null
  const order = ['eda', 'review', 'preprocess', 'unknown']
  const segments = order
    .filter(k => chains[k]?.total_tokens)
    .map(k => ({ key: k, pct: (chains[k].total_tokens / total) * 100 }))

  return (
    <div className='flex h-1 rounded-full overflow-hidden gap-px mt-1'>
      {segments.map(({ key, pct }) => (
        <div
          key={key}
          className={`${CHAIN_COLORS[key] ?? 'bg-gray-300'} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      ))}
    </div>
  )
}

export function LLMStatsWidget() {
  const { stats, connected, error, reset, resetting } = useLLMStats()
  const [expanded, setExpanded] = useState(false)

  const hasData = stats && stats.totals.calls > 0
  const chains  = stats?.chains ?? {}

  return (
    <div className='rounded-xl border border-gray-100 bg-white shadow-sm overflow-hidden'>

      {/* ── Header row ─────────────────────────────────────────────── */}
      <button
        onClick={() => setExpanded(v => !v)}
        className='w-full flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 transition-colors'
      >
        <div className='flex items-center gap-2'>
          {/* spark icon */}
          <span className='text-primary-400 text-sm'>✦</span>
          <span className='text-xs font-semibold text-gray-700'>LLM Usage</span>
          {error && (
            <span className='text-[10px] text-amber-500'>{error}</span>
          )}
          {connected && !error && (
            <span className='text-[10px] text-green-400' title='Live via SSE'>●</span>
          )}
        </div>

        <div className='flex items-center gap-3'>
          {hasData && (
            <>
              <span className='text-xs tabular-nums text-gray-500'>
                {fmt(stats.totals.total_tokens)} tok
              </span>
              <span className='text-xs tabular-nums font-semibold text-gray-800'>
                {fmtCost(stats.totals.cost_usd)}
              </span>
            </>
          )}
          {!hasData && (
            <span className='text-[11px] text-gray-400'>no data</span>
          )}
          <svg
            width='12' height='12' viewBox='0 0 12 12' fill='none'
            className={`text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
          >
            <path d='M2 4l4 4 4-4' stroke='currentColor' strokeWidth='1.5'
                  strokeLinecap='round' strokeLinejoin='round' />
          </svg>
        </div>
      </button>

      {/* mini stacked bar always visible */}
      {hasData && (
        <div className='px-4 pb-1.5 -mt-1'>
          <MiniBar chains={chains} total={stats.totals.total_tokens} />
        </div>
      )}

      {/* ── Expanded panel ─────────────────────────────────────────── */}
      {expanded && (
        <div className='border-t border-gray-100'>

          {/* totals summary */}
          {hasData && (
            <div className='px-4 py-2 grid grid-cols-4 gap-2 bg-gray-50/50'>
              {[
                { label: 'Calls',    value: String(stats.totals.calls) },
                { label: 'Input',    value: `${fmt(stats.totals.prompt_tokens)} tok` },
                { label: 'Output',   value: `${fmt(stats.totals.compl_tokens)} tok` },
                { label: 'Est. cost',value: fmtCost(stats.totals.cost_usd) },
              ].map(({ label, value }) => (
                <div key={label} className='flex flex-col items-center'>
                  <span className='text-[9px] text-gray-400 uppercase tracking-wider'>{label}</span>
                  <span className='text-xs font-semibold text-gray-800 tabular-nums'>{value}</span>
                </div>
              ))}
            </div>
          )}

          {/* per-chain rows */}
          <div className='px-4 py-1'>
            {/* header */}
            <div className='flex items-center gap-3 pb-1 border-b border-gray-100'>
              <span className='text-[9px] text-gray-400 uppercase tracking-wider w-24'>Chain</span>
              <span className='text-[9px] text-gray-400 uppercase tracking-wider w-28'>Model</span>
              <span className='text-[9px] text-gray-400 uppercase tracking-wider grow'>Tokens</span>
              <span className='text-[9px] text-gray-400 uppercase tracking-wider'>Cost</span>
              <span className='text-[9px] text-gray-400 uppercase tracking-wider w-14 text-right'>Latency</span>
            </div>

            {hasData
              ? Object.entries(chains).map(([name, s]) => (
                  <ChainRow key={name} name={name} s={s} />
                ))
              : (
                <p className='text-[11px] text-gray-400 py-3 text-center'>
                  No LLM calls recorded yet.
                </p>
              )
            }
          </div>

          {/* reset button */}
          <div className='px-4 py-2 border-t border-gray-50 flex justify-between items-center'>
            <span className='text-[9px] text-gray-400'>
              Resets on server restart
            </span>
            <button
              onClick={() => reset()}
              disabled={resetting || !hasData}
              className='text-[10px] px-2 py-1 rounded border border-gray-200 text-gray-500
                         hover:border-red-200 hover:text-red-500 disabled:opacity-40
                         disabled:cursor-not-allowed transition-colors'
            >
              {resetting ? 'Clearing…' : 'Reset stats'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}