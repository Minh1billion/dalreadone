import { useState, useEffect } from 'react'
import { useMutation } from '@tanstack/react-query'
import { llmStatsApi, type LLMStatsResponse } from '../api/llmStats'

export function useLLMStats() {
  const [stats,     setStats]     = useState<LLMStatsResponse | null>(null)
  const [connected, setConnected] = useState(false)
  const [error,     setError]     = useState<string | null>(null)

  useEffect(() => {
    const url = llmStatsApi.streamUrl()
    const es  = new EventSource(url)

    es.onopen = () => {
      setConnected(true)
      setError(null)
    }

    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data) as LLMStatsResponse
        setStats(data)
      } catch {

      }
    }

    es.onerror = () => {
      setConnected(false)
      setError('SSE connection lost — reconnecting…')
    }

    return () => {
      es.close()
      setConnected(false)
    }
  }, [])

  const resetMutation = useMutation({
    mutationFn: llmStatsApi.reset,
  })

  return {
    stats,
    connected,
    error,
    reset:     resetMutation.mutate,
    resetting: resetMutation.isPending,
  }
}