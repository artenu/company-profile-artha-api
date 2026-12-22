import { useState } from 'react'
import { Spinner } from '@/components/ui'
import { api } from '@/lib/api'

// Uploads right away; the article stores the returned { src, width, height }.
export function CoverField({ cover, onChange }) {
  const [uploading, setUploading] = useState(false)
  // Share of the file sent, 0–1. At 1 the server is still converting it to WebP.
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')

  async function handleFile(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    setProgress(0)
    setError('')
    try {
      onChange(await api.uploadImage(file, setProgress))
    } catch (e) {
      setError(
        e.status === 413 ? 'The image is larger than 10 MB: make it smaller first.' : e.message,
      )
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="cover-field">
      <div className="cover-preview">
        {cover ? <img src={cover.src} alt="" /> : <span className="muted">No cover image</span>}
        {uploading && (
          <div className="cover-progress" role="status">
            <Spinner />
            {progress < 1 ? `Uploading ${Math.round(progress * 100)}%` : 'Processing…'}
            <progress max={1} value={progress} />
          </div>
        )}
      </div>
      <div>
        <label className={uploading ? 'button disabled' : 'button'}>
          {uploading && <Spinner />}
          {uploading ? 'Uploading…' : cover ? 'Replace cover image' : 'Upload cover image'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFile}
            disabled={uploading}
            hidden
          />
        </label>
        <p className="hint">
          Landscape JPG, PNG or WebP, under 10 MB. Saved as WebP, at most 1600 px wide.
          {cover && ` Current: ${cover.width} × ${cover.height} px.`}
        </p>
        {error && <p className="alert small">{error}</p>}
      </div>
    </div>
  )
}
