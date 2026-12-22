// Every call goes to the same origin as the page, so the browser sends the session cookie itself.

export class ApiError extends Error {
  constructor(status, messages) {
    super(messages.join('\n'))
    this.status = status
    this.messages = messages
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const isFile = body instanceof FormData
  const response = await fetch(`/api${path}`, {
    method,
    headers: body && !isFile ? { 'Content-Type': 'application/json' } : undefined,
    body: body && !isFile ? JSON.stringify(body) : body,
  })
  if (response.status === 204) return null

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    // NestJS sends `message` as one string, or as a list for validation errors.
    const messages = [data.message ?? `Request failed (${response.status})`].flat()
    throw new ApiError(response.status, messages)
  }
  return data
}

export const api = {
  signIn: (email, password) =>
    request('/auth/sign-in', { method: 'POST', body: { email, password } }),
  signOut: () => request('/auth/sign-out', { method: 'POST' }),
  me: () => request('/auth/me'),

  listArticles: () => request('/admin/articles'),
  getArticle: (id) => request(`/admin/articles/${id}`),
  createArticle: (article) => request('/admin/articles', { method: 'POST', body: article }),
  updateArticle: (id, article) =>
    request(`/admin/articles/${id}`, { method: 'PUT', body: article }),
  deleteArticle: (id) => request(`/admin/articles/${id}`, { method: 'DELETE' }),
  publish: () => request('/admin/publish', { method: 'POST' }),

  /** One language's text ({ title, category, excerpt, body }) translated into the other (DeepL). */
  translate: (from, text) => request('/admin/translate', { method: 'POST', body: { from, text } }),
  /** The DeepL quota: { configured, used, limit }. */
  translationUsage: () => request('/admin/translate/usage'),

  /** `onProgress` gets the share of the file sent so far, 0–1 (fetch cannot report it, XHR can). */
  uploadImage: (file, onProgress) =>
    new Promise((resolve, reject) => {
      const form = new FormData()
      form.append('image', file)
      const xhr = new XMLHttpRequest()
      xhr.open('POST', '/api/admin/uploads')
      xhr.responseType = 'json'
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded / event.total)
      }
      xhr.onload = () => {
        const data = xhr.response ?? {}
        if (xhr.status >= 200 && xhr.status < 300) return resolve(data)
        reject(new ApiError(xhr.status, [data.message ?? `Request failed (${xhr.status})`].flat()))
      }
      xhr.onerror = () => reject(new ApiError(0, ['The upload failed: check the connection']))
      xhr.send(form)
    }),
}
