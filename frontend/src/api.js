const BASE_URL = '/api'

function authHeaders() {
  const token = localStorage.getItem('edupilot_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    ...options,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(data?.detail || `${res.status} ${res.statusText}`)
  }
  return data
}

export const getHealth = () => request('/health')

export const signup = (payload) =>
  request('/auth/signup', { method: 'POST', body: JSON.stringify(payload) })

export const login = (payload) =>
  request('/auth/login', { method: 'POST', body: JSON.stringify(payload) })

export const getDocuments = () => request('/documents')

export const getKnowledgeGraph = () => request('/knowledge-graph')

export const getHistory = () => request('/history')

export const generateLessonPlan = (payload) =>
  request('/ai/lesson', { method: 'POST', body: JSON.stringify(payload) })

export const generateQuiz = (payload) =>
  request('/ai/quiz', { method: 'POST', body: JSON.stringify(payload) })

export const simplifyTopic = (payload) =>
  request('/ai/simplify', { method: 'POST', body: JSON.stringify(payload) })

export const generateActivity = (payload) =>
  request('/ai/activity', { method: 'POST', body: JSON.stringify(payload) })

export const adaptContent = (payload) =>
  request('/ai/adapt', { method: 'POST', body: JSON.stringify(payload) })

export const generateMindMap = (payload) =>
  request('/ai/mindmap', { method: 'POST', body: JSON.stringify(payload) })

export const generateFlashcards = (payload) =>
  request('/ai/flashcards', { method: 'POST', body: JSON.stringify(payload) })

export function uploadDocument(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${BASE_URL}/documents/upload`)

    const token = localStorage.getItem('edupilot_token')
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }

    xhr.onload = () => {
      let data = null
      try {
        data = JSON.parse(xhr.responseText)
      } catch {
        // non-JSON response
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data)
      } else {
        reject(new Error(data?.detail || `${xhr.status} ${xhr.statusText}`))
      }
    }

    xhr.onerror = () => reject(new Error('Network error during upload'))

    const formData = new FormData()
    formData.append('file', file)
    xhr.send(formData)
  })
}
