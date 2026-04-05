import { useState, useEffect, useRef, useCallback } from 'react'
import { suggestApi, type OperationConfig, type SuggestTask } from '../api/preprocess'

const POLL_INTERVAL = 1500

type SuggestState = {
  taskId:     string | null
  status:     SuggestTask['status'] | null
  progress:   number
  steps:      OperationConfig[] | null
  startError: string | null
  taskError:  string | null
}

const INITIAL: SuggestState = {
  taskId:     null,
  status:     null,
  progress:   0,
  steps:      null,
  startError: null,
  taskError:  null,
}

export function useSuggest() {
  const [state,    setState]    = useState<SuggestState>(INITIAL)
  const [starting, setStarting] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [])

  const startPoll = useCallback((taskId: string) => {
    stopPoll()
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await suggestApi.status(taskId)
        setState(prev => ({
          ...prev,
          status:    data.status,
          progress:  data.progress,
          steps:     data.result,
          taskError: data.status === 'error' ? (data.error ?? 'Unknown error') : null,
        }))
        if (data.status === 'done' || data.status === 'error') {
          stopPoll()
        }
      } catch {
        stopPoll()
        setState(prev => ({ ...prev, taskError: 'Failed to fetch suggest status' }))
      }
    }, POLL_INTERVAL)
  }, [stopPoll])

  const start = useCallback(async (reviewTaskId: string, edaTaskId: string) => {
    setStarting(true)
    setState(prev => ({ ...prev, startError: null, taskError: null, steps: null }))
    try {
      const { data } = await suggestApi.start(edaTaskId, reviewTaskId)
      setState(prev => ({ ...prev, taskId: data.task_id, status: 'pending', progress: 0 }))
      startPoll(data.task_id)
    } catch (e: any) {
      setState(prev => ({ ...prev, startError: e?.response?.data?.detail ?? 'Failed to start suggest' }))
    } finally {
      setStarting(false)
    }
  }, [startPoll])

  const startFromEda = useCallback(async (edaTaskId: string) => {
    setStarting(true)
    setState(prev => ({ ...prev, startError: null, taskError: null, steps: null }))
    try {
      const { data } = await suggestApi.startFromEda(edaTaskId)
      setState(prev => ({ ...prev, taskId: data.task_id, status: 'pending', progress: 0 }))
      startPoll(data.task_id)
    } catch (e: any) {
      setState(prev => ({ ...prev, startError: e?.response?.data?.detail ?? 'Failed to start suggest' }))
    } finally {
      setStarting(false)
    }
  }, [startPoll])

  const reset = useCallback(() => {
    stopPoll()
    setState(INITIAL)
    setStarting(false)
  }, [stopPoll])

  useEffect(() => () => stopPoll(), [stopPoll])

  return {
    taskId:     state.taskId,
    isRunning:  state.status === 'pending' || state.status === 'running',
    isDone:     state.status === 'done',
    isError:    state.status === 'error',
    progress:   state.progress,
    steps:      state.steps,
    startError: state.startError,
    taskError:  state.taskError,
    starting,
    start,
    startFromEda,
    reset,
  }
}