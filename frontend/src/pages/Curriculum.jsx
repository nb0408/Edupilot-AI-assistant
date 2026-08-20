import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDocuments, uploadDocument } from '../api'
import PageHeader from '../components/PageHeader.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Button from '../components/Button.jsx'

export default function Curriculum() {
  const fileInputRef = useRef(null)

  const [selectedFile, setSelectedFile] = useState(null)
  const [progress, setProgress] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  const [documents, setDocuments] = useState([])
  const [loadingDocs, setLoadingDocs] = useState(true)
  const [listError, setListError] = useState(null)

  const loadDocuments = async () => {
    setLoadingDocs(true)
    setListError(null)
    try {
      const docs = await getDocuments()
      setDocuments(docs)
    } catch (err) {
      setListError(err.message)
    } finally {
      setLoadingDocs(false)
    }
  }

  useEffect(() => {
    loadDocuments()
  }, [])

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null
    setUploadError(null)
    setSuccessMessage(null)

    if (file && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setSelectedFile(null)
      setUploadError('Please select a PDF file.')
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    setSelectedFile(file)
  }

  const handleUpload = async () => {
    if (!selectedFile) {
      setUploadError('Choose a PDF file first.')
      return
    }

    setUploading(true)
    setUploadError(null)
    setSuccessMessage(null)
    setProgress(0)

    try {
      const doc = await uploadDocument(selectedFile, setProgress)
      setSuccessMessage(
        `Uploaded "${doc.filename}" — ${doc.page_count} pages, ${doc.chunk_count} chunks, ${doc.concept_count} concepts extracted.`
      )
      setSelectedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      await loadDocuments()
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Curriculum"
        description="Upload PDFs so lessons, quizzes, and activities can be grounded in your own material."
        actions={
          <Link
            to="/knowledge-graph"
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-100"
          >
            View knowledge graph →
          </Link>
        }
      />

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-medium text-slate-900">Upload a PDF</h2>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
          className="block w-full text-sm text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-sm file:text-white"
        />

        {uploadError && <div className="mt-3"><ErrorBanner message={uploadError} /></div>}

        {successMessage && (
          <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            {successMessage}
          </div>
        )}

        {uploading && (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded bg-slate-200">
              <div className="h-full bg-slate-900 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-500">Uploading… {progress}%</p>
          </div>
        )}

        <Button
          onClick={handleUpload}
          disabled={!selectedFile}
          loading={uploading}
          className="mt-4"
        >
          {uploading ? 'Uploading…' : 'Upload'}
        </Button>
      </div>

      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-medium text-slate-900">Uploaded documents</h2>

        {loadingDocs && <p className="text-sm text-slate-500">Loading…</p>}
        <ErrorBanner message={listError} />
        {!loadingDocs && !listError && documents.length === 0 && (
          <EmptyState
            title="No documents uploaded yet"
            description="Upload a PDF above to start grounding AI-generated content in your curriculum."
          />
        )}

        {documents.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">Filename</th>
                  <th className="py-2 pr-4 font-medium">Pages</th>
                  <th className="py-2 pr-4 font-medium">Chunks</th>
                  <th className="py-2 pr-4 font-medium">Concepts</th>
                  <th className="py-2 pr-4 font-medium">Upload date</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc.id} className="border-b border-slate-100 text-slate-700">
                    <td className="py-2 pr-4">{doc.filename}</td>
                    <td className="py-2 pr-4">{doc.page_count ?? '—'}</td>
                    <td className="py-2 pr-4">{doc.chunk_count}</td>
                    <td className="py-2 pr-4">
                      {doc.concept_count > 0 ? (
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                          {doc.concept_count}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2 pr-4">{new Date(doc.upload_date).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
