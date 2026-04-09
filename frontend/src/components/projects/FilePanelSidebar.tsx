import { useState, useRef, useEffect, type RefObject } from 'react'
import { IconTrash, IconDownload, IconDots } from '../ui/icons'

interface FilePanelProps {
  files: any[]
  activeFileId: number | null
  isLoading: boolean
  isUploading: boolean
  uploadProgress: number
  uploadError: string | null
  inputRef: RefObject<HTMLInputElement | null>
  onSelectFile: (id: number) => void
  onDownload: (id: number, filename: string) => void
  onDelete: (id: number) => void
  onTriggerFilePicker: () => void
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

function ContextMenu({
  x, y, onDownload, onDelete, onClose,
}: { x: number; y: number; onDownload: () => void; onDelete: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onClose])

  return (
    <div
      ref={ref}
      style={{ top: y, left: x }}
      className='fixed z-50 min-w-35 bg-white border border-gray-200 rounded-lg shadow-lg py-1 text-sm'
    >
      <button
        onClick={() => { onDownload(); onClose() }}
        className='w-full text-left px-3 py-2 text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2'
      >
        <IconDownload />
        Download file
      </button>
      <button
        onClick={() => { onDelete(); onClose() }}
        className='w-full text-left px-3 py-2 text-red-500 hover:bg-red-50 transition-colors flex items-center gap-2'
      >
        <IconTrash />
        Delete file
      </button>
    </div>
  )
}

export function FilePanelSidebar({
  files, activeFileId, isLoading, isUploading, uploadProgress,
  uploadError, inputRef, onSelectFile, onDownload, onDelete, onTriggerFilePicker, onFileChange,
}: FilePanelProps) {
  const [menu, setMenu] = useState<{ x: number; y: number; fileId: number; filename: string } | null>(null)

  const openMenu = (e: React.MouseEvent, fileId: number, filename: string) => {
    e.stopPropagation()
    setMenu({ x: e.clientX, y: e.clientY, fileId, filename })
  }

  return (
    <>
      <aside className='h-full bg-white border-r border-gray-100 flex flex-col overflow-hidden'>
        <div className='px-4 py-3 border-b border-gray-100 flex items-center justify-between shrink-0'>
          <span className='text-xs font-semibold text-gray-500 uppercase tracking-wider'>Files</span>
          <button
            onClick={onTriggerFilePicker}
            disabled={isUploading}
            className='text-xs px-2 py-1 rounded bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-colors'
          >
            + Upload
          </button>
          <input ref={inputRef} type='file' accept='.csv,.xlsx,.xls' className='hidden' onChange={onFileChange} />
        </div>

        {isUploading && (
          <div className='px-4 py-2 border-b border-gray-100 shrink-0'>
            <div className='flex justify-between text-xs text-gray-500 mb-1'>
              <span>Uploading…</span><span>{uploadProgress}%</span>
            </div>
            <div className='h-1 bg-gray-100 rounded-full overflow-hidden'>
              <div className='h-full bg-primary-500 transition-all' style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        )}

        {uploadError && (
          <p className='px-4 py-2 text-xs text-red-500 border-b border-gray-100 shrink-0'>{uploadError}</p>
        )}

        <ul className='flex-1 overflow-y-auto py-1'>
          {isLoading ? (
            <li className='px-4 py-3 text-xs text-gray-400'>Loading…</li>
          ) : files.length === 0 ? (
            <li className='px-4 py-6 text-xs text-gray-400 text-center'>No files yet</li>
          ) : (
            files.map((f: any) => (
              <li key={f.id} className='flex items-center group'>
                <button
                  onClick={() => onSelectFile(f.id)}
                  className={`flex-1 text-left px-4 py-2.5 text-sm truncate transition-colors ${
                    f.id === activeFileId
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {f.filename}
                </button>
                <button
                  onClick={(e) => openMenu(e, f.id, f.filename)}
                  className='opacity-0 group-hover:opacity-100 px-2 py-2 text-gray-400 hover:text-gray-600 transition-all'
                >
                  <IconDots />
                </button>
              </li>
            ))
          )}
        </ul>
      </aside>

      {menu && (
        <ContextMenu
          x={menu.x} y={menu.y}
          onDownload={() => onDownload(menu.fileId, menu.filename)}
          onDelete={() => onDelete(menu.fileId)}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  )
}