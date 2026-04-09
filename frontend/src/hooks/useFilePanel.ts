import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../store/authStore'
import { useFiles, useDeleteFile } from './useFiles'
import { filesApi } from '../api/files'
import type { FilePreview } from '../api/files'

interface Options {
  projectId: number
  activeFileId: number | null
  onSelectFile: (id: number) => void
}

export function useFilePanel({ projectId, activeFileId, onSelectFile }: Options) {
  const inputRef       = useRef<HTMLInputElement>(null)
  const queryClient    = useQueryClient()
  const filesQuery     = useFiles(projectId)
  const deleteMutation = useDeleteFile(projectId)

  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [uploadError,    setUploadError]    = useState<string | null>(null)

  const isUploading = uploadProgress !== null

  const previewQuery = useQuery<FilePreview>({
    queryKey: ['file-preview', projectId, activeFileId],
    enabled:  !!activeFileId,
    staleTime: 5 * 60 * 1000,
    retry: 0,
    queryFn: async () => {
      const { data } = await filesApi.preview(projectId, activeFileId!)
      return data
    },
  })

  function triggerFilePicker() {
    inputRef.current?.click()
  }

  function triggerRefresh() {
    queryClient.invalidateQueries({ queryKey: ['files', projectId] })
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadError(null)
    setUploadProgress(0)

    const formData = new FormData()
    formData.append('file', file)

    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest()

        xhr.upload.addEventListener('progress', (ev) => {
          if (ev.lengthComputable)
            setUploadProgress(Math.round((ev.loaded / ev.total) * 100))
        })

        xhr.addEventListener('load', () => {
          if (xhr.status < 300) {
            resolve()
          } else {
            try {
              const body = JSON.parse(xhr.responseText)
              reject(new Error(body?.detail ?? `Upload failed (${xhr.status})`))
            } catch {
              reject(new Error(`Upload failed (${xhr.status})`))
            }
          }
        })

        xhr.addEventListener('error', () => reject(new Error('Network error — check your connection')))
        xhr.addEventListener('abort', () => reject(new Error('Upload cancelled')))

        const token   = useAuthStore.getState().accessToken
        const baseURL = import.meta.env.VITE_API_BASE_URL ?? ''
        xhr.open('POST', `${baseURL}/projects/${projectId}/files`)
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
        xhr.withCredentials = true
        xhr.send(formData)
      })

      await queryClient.invalidateQueries({ queryKey: ['files', projectId] })

      if (activeFileId)
        await queryClient.invalidateQueries({ queryKey: ['file-preview', projectId, activeFileId] })

    } catch (err: any) {
      setUploadError(err.message ?? 'Upload failed')
    } finally {
      setUploadProgress(null)
      e.target.value = ''
    }
  }

  async function handleDownload(fileId: number, filename: string) {
    const { data } = await filesApi.download(projectId, fileId)
    const url = URL.createObjectURL(new Blob([data]))
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleDelete(fileId: number) {
    if (activeFileId === fileId) onSelectFile(0)
    await deleteMutation.mutateAsync(fileId)
  }

  const previewError: string | null = (() => {
    if (!previewQuery.isError) return null
    const err = previewQuery.error as any
    return err?.response?.data?.detail ?? err?.message ?? 'Failed to load preview'
  })()

  return {
    inputRef,
    files:          filesQuery.data ?? [],
    isLoading:      filesQuery.isLoading,
    isUploading,
    uploadProgress,
    uploadError,
    triggerFilePicker,
    triggerRefresh,
    handleFileChange,
    handleDownload,
    handleDelete,
    preview:        previewQuery.data ?? null,
    previewLoading: previewQuery.isPending,
    previewError,
  }
}