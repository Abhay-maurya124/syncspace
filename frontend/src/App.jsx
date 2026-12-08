import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import AuthScreen from './components/auth/AuthScreen'
import AiPanel from './components/workspace/AiPanel'
import AppModals from './components/workspace/AppModals'
import DocumentEditor from './document/DocumentEditor'
import HomePage from './components/workspace/HomePage'
import Sidebar from './components/workspace/Sidebar'
import './App.css'

axios.defaults.withCredentials = true

export default function App() {
  const savedUser = (() => { try { return JSON.parse(localStorage.getItem('syncspace-user')) } catch { return null } })()
  const [user, setUser] = useState(savedUser)
  const [workspaces, setWorkspaces] = useState([])
  const [activeWorkspace, setActiveWorkspace] = useState(null)
  const [workspaceMembers, setWorkspaceMembers] = useState([])
  const [workspaceOwnerId, setWorkspaceOwnerId] = useState(null)
  const [membersWorkspaceId, setMembersWorkspaceId] = useState(null)
  const [membersLoading, setMembersLoading] = useState(false)
  const [documents, setDocuments] = useState([])
  const [activeDocument, setActiveDocument] = useState(null)
  const [loading, setLoading] = useState(Boolean(savedUser))
  const [modal, setModal] = useState(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiAnswer, setAiAnswer] = useState('')
  const [toast, setToast] = useState('')
  const saveTimer = useRef(null)
  const toastTimer = useRef(null)

  const notify = useCallback((message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2600)
  }, [])

  const activeMembership = activeWorkspace?.members?.find((member) => (
    String(member.userId?._id || member.userId) === String(user?.id)
  ))
  const canEditWorkspace = ['Admin', 'Editor'].includes(activeMembership?.role)
  const isWorkspaceViewer = activeMembership?.role === 'Viewer'

  const loadWorkspaceMembers = useCallback(async () => {
    if (!activeWorkspace?._id) return
    setMembersLoading(true)
    try {
      const { data } = await axios.get(`/api/v1/workspace/${activeWorkspace._id}`)
      setWorkspaceMembers(data.workspace.members || [])
      setMembersWorkspaceId(activeWorkspace._id)
      const owner = data.workspace.workspaceownerId
      setWorkspaceOwnerId(typeof owner === 'string' ? owner : owner?._id)
    } finally {
      setMembersLoading(false)
    }
  }, [activeWorkspace?._id])

  const openModal = (modalName) => {
    setModal(modalName)
    if (modalName === 'members') {
      loadWorkspaceMembers().catch((err) => notify(err.response?.data?.message || 'Could not load workspace members'))
    }
  }

  useEffect(() => {
    if (!user) return
    axios.get('/api/v1/workspace/getAllWorkspaces')
      .then(({ data }) => {
        setWorkspaces(data.workspaces || [])
        if (data.workspaces?.length) setActiveWorkspace(data.workspaces[0])
      })
      .catch((err) => {
        if (err.response?.status === 401) {
          localStorage.removeItem('syncspace-user')
          setUser(null)
          setWorkspaces([])
          setActiveWorkspace(null)
          return
        }
        notify('Could not load workspaces')
      })
      .finally(() => setLoading(false))
  }, [notify, user])

  useEffect(() => {
    if (!activeWorkspace) return
    axios.get(`/api/v2/document/${activeWorkspace._id}/documents`)
      .then(({ data }) => setDocuments(data.documents || []))
      .catch(() => setDocuments([]))
  }, [activeWorkspace])

  const logout = () => {
    localStorage.removeItem('syncspace-user')
    setUser(null)
    setActiveWorkspace(null)
  }

  const createWorkspace = async (event) => {
    event.preventDefault()
    const name = new FormData(event.currentTarget).get('name')?.trim()
    if (!name) return
    try {
      const { data } = await axios.post('/api/v1/workspace/createworkspace', { workspacename: name })
      setWorkspaces(prev => [data.workspace, ...prev])
      setActiveWorkspace(data.workspace)
      setModal(null)
      notify('Workspace created')
    } catch (err) {
      notify(err.response?.data?.message || 'Could not create workspace')
    }
  }

  const createDocument = async () => {
    if (!activeWorkspace) { setModal('workspace'); return }
    if (!canEditWorkspace) {
      notify('Your workspace role cannot create documents')
      return
    }
    try {
      const { data } = await axios.post(`/api/v2/document/${activeWorkspace._id}/documents`, { title: 'Untitled', content: '' })
      setDocuments(prev => [data.document, ...prev])
      setActiveDocument(data.document)
    } catch (err) {
      notify(err.response?.data?.message || 'Could not create document')
    }
  }

  const updateActiveDocument = (patch) => {
    const updated = { ...activeDocument, ...patch }
    setActiveDocument(updated)
    setDocuments(prev => prev.map(doc => doc._id === updated._id ? updated : doc))
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(async () => {
      try {
        await axios.put(`/api/v2/document/${updated._id}`, patch)
      } catch {
        notify('Changes could not be saved')
      }
    }, 700)
  }

  const deleteDocument = async () => {
    if (!activeDocument) return
    try {
      await axios.delete(`/api/v2/document/${activeDocument._id}`)
      setDocuments(prev => prev.filter(doc => doc._id !== activeDocument._id))
      setActiveDocument(null)
      notify('Document moved to trash')
    } catch (err) {
      notify(err.response?.data?.message || 'Could not delete document')
    }
  }

  const addMember = async (event) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      await axios.post(`/api/v1/workspace/addmember/${activeWorkspace._id}`, { email: form.get('email'), role: form.get('role') })
      notify('Member invited')
      formElement.reset()
    } catch (err) {
      notify(err.response?.data?.message || 'Could not invite member')
      return
    }
    try {
      await loadWorkspaceMembers()
    } catch {
      notify('Member invited, but the member list could not be refreshed')
    }
  }

  const removeMember = async (member) => {
    const memberId = member.userId?._id || member.userId
    try {
      await axios.delete(`/api/v1/workspace/${activeWorkspace._id}/members/${memberId}`)
    } catch (err) {
      notify(err.response?.data?.message || 'Could not remove member')
      return
    }
    notify('Member removed')
    try {
      await loadWorkspaceMembers()
    } catch {
      notify('Member removed, but the member list could not be refreshed')
    }
  }

  const runAI = (prompt) => {
    const source = activeDocument?.content?.trim() || 'This workspace'
    setAiPrompt(prompt)
    if (prompt === 'Summarize') setAiAnswer(`Summary:\n\n${source.slice(0, 180)}${source.length > 180 ? '...' : ''}`)
    else if (prompt === 'Improve writing') setAiAnswer(`Suggested rewrite:\n\n${source || 'Start with a clear idea, add supporting details, and finish with a next step.'}`)
    else setAiAnswer(`I can help you turn these notes into a polished plan. For “${source.slice(0, 60) || 'your document'}”, start with a goal, define three priorities, and add owners and deadlines.`)
  }

  const copyDocumentLink = async () => {
    await navigator.clipboard?.writeText(window.location.href)
    notify('Link copied')
    setModal(null)
  }

  if (!user) return <AuthScreen onLogin={setUser} />

  if (loading) {
    return <div className="loading-screen"><div className="brand-mark">S</div><span>Loading SyncSpace</span></div>
  }

  return (
    <div className="app-shell">
      <Sidebar
        user={user}
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        documents={documents}
        activeDocument={activeDocument}
        canEditWorkspace={canEditWorkspace}
        collapsed={sidebarCollapsed}
        onCollapse={setSidebarCollapsed}
        onWorkspaceChange={workspace => { setActiveWorkspace(workspace); setActiveDocument(null) }}
        onDocumentSelect={setActiveDocument}
        onCreateDocument={createDocument}
        onOpenAI={() => setAiOpen(true)}
        onOpenModal={openModal}
      />

      <main className="main-area">
        {activeDocument ? (
          <DocumentEditor
            user={user}
            activeWorkspace={activeWorkspace}
            activeDocument={activeDocument}
            readOnly={!canEditWorkspace}
            isViewer={isWorkspaceViewer}
            onUpdateDocument={updateActiveDocument}
            onOpenMembers={() => openModal('members')}
            onOpenAI={() => setAiOpen(true)}
            onOpenPageActions={() => setModal('page')}
          />
        ) : (
          <HomePage
            user={user}
            activeWorkspace={activeWorkspace}
            documents={documents}
            canEditWorkspace={canEditWorkspace}
            onCreateDocument={createDocument}
            onOpenWorkspace={() => setModal('workspace')}
            onOpenAI={() => setAiOpen(true)}
            onDocumentSelect={setActiveDocument}
          />
        )}
      </main>

      {aiOpen && (
        <AiPanel
          prompt={aiPrompt}
          answer={aiAnswer}
          onPromptChange={setAiPrompt}
          onClose={() => setAiOpen(false)}
          onRun={runAI}
        />
      )}

      <AppModals
        modal={modal}
        user={user}
        workspace={activeWorkspace}
        workspaceMembers={workspaceMembers}
        workspaceOwnerId={workspaceOwnerId}
        membersWorkspaceId={membersWorkspaceId}
        membersLoading={membersLoading}
        onClose={() => setModal(null)}
        onCreateWorkspace={createWorkspace}
        onAddMember={addMember}
        onRemoveMember={removeMember}
        onCopyLink={copyDocumentLink}
        onDeleteDocument={deleteDocument}
        onLogout={logout}
      />
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
