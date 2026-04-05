// src/api/llmStats.ts

import { api } from './axios'

export type ChainStats = {
  calls:          number
  prompt_tokens:  number
  compl_tokens:   number
  total_tokens:   number
  cost_usd:       number
  avg_latency_ms: number
  model:          string
}

export type LLMStatsResponse = {
  chains: Record<string, ChainStats>
  totals: {
    calls:         number
    prompt_tokens: number
    compl_tokens:  number
    total_tokens:  number
    cost_usd:      number
  }
}

export const llmStatsApi = {
  get:    ()  => api.get<LLMStatsResponse>('/api/llm/stats'),
  reset:  ()  => api.post('/api/llm/stats/reset'),
  streamUrl: () => `${api.defaults.baseURL ?? ''}/api/llm/stats/stream`,
}