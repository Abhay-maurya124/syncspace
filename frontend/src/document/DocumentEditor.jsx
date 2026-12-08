import { Fragment, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import Avatar from '../components/common/Avatar'
import Icon from '../components/common/Icon'

const projectTokenPattern = /\[\[syncspace:(sprint|ticket):([a-f\d]{24})\]\]/gi
const commands = [
  { type: 'sprint', label: 'New sprint', description: 'Add a sprint to this page' },
]

const projectToken = (type, id) => `[[syncspace:${type}:${id}]]`

const parseContent = (content) => {
  const blocks = []
  const pattern = new RegExp(projectTokenPattern.source, 'gi')
  let cursor = 0
  let match

  while ((match = pattern.exec(content)) !== null) {
    blocks.push({ type: 'text', value: content.slice(cursor, match.index) })
    blocks.push({ type: match[1].toLowerCase(), id: match[2] })
    cursor = match.index + match[0].length
  }

  blocks.push({ type: 'text', value: content.slice(cursor) })
  return blocks
}

const serializeContent = (blocks) => blocks.map(block => (
  block.type === 'text' ? block.value : projectToken(block.type, block.id)
)).join('')

const getCaretPoint = (textarea, position) => {
  const rect = textarea.getBoundingClientRect()
  const styles = window.getComputedStyle(textarea)
  const mirror = document.createElement('div')
  mirror.style.position = 'fixed'
  mirror.style.visibility = 'hidden'
  mirror.style.whiteSpace = 'pre-wrap'
  mirror.style.overflowWrap = 'break-word'
  mirror.style.boxSizing = 'border-box'
  mirror.style.width = `${rect.width}px`
  mirror.style.top = `${rect.top - textarea.scrollTop}px`
  mirror.style.left = `${rect.left - textarea.scrollLeft}px`
  for (const property of ['font', 'letterSpacing', 'lineHeight', 'padding', 'border', 'textIndent', 'wordSpacing']) {
    mirror.style[property] = styles[property]
  }

  mirror.textContent = textarea.value.slice(0, position) || '\u200b'
  const marker = document.createElement('span')
  marker.textContent = '\u200b'
  mirror.append(marker)
  document.body.append(mirror)
  const markerRect = marker.getBoundingClientRect()
  mirror.remove()

  return {
    left: Math.min(Math.max(8, markerRect.left), window.innerWidth - 220),
    top: Math.min(markerRect.bottom + 5, window.innerHeight - 140),
  }
}

export default function DocumentEditor({ user, activeWorkspace, activeDocument, readOnly, isViewer, onUpdateDocument, onOpenMembers, onOpenAI, onOpenPageActions }) {
  const [tickets, setTickets] = useState([])
  const [sprints, setSprints] = useState([])
  const [commandMenu, setCommandMenu] = useState(null)
  const [activeCommandIndex, setActiveCommandIndex] = useState(0)
  const [pendingCommand, setPendingCommand] = useState(null)
  const [focusTarget, setFocusTarget] = useState(null)
  const [ticketFormSprintId, setTicketFormSprintId] = useState(null)
  const [sprintEditingId, setSprintEditingId] = useState(null)
  const [projectError, setProjectError] = useState('')
  const contentRef = useRef(activeDocument.content || '')
  const updateDocumentRef = useRef(onUpdateDocument)
  const textareaRefs = useRef({})

  contentRef.current = activeDocument.content || ''
  updateDocumentRef.current = onUpdateDocument

  useEffect(() => {
    if (!activeDocument?._id) return
    let cancelled = false
    setTickets([])
    setSprints([])
    Promise.all([
      axios.get(`/api/v2/document/${activeDocument._id}/tickets`),
      axios.get(`/api/v2/document/${activeDocument._id}/sprints`),
    ])
      .then(([ticketResult, sprintResult]) => {
        if (cancelled) return
        const loadedTickets = ticketResult.data.tickets || []
        const loadedSprints = sprintResult.data.sprints || []
        setTickets(loadedTickets)
        setSprints(loadedSprints)
        setProjectError('')

        const cleanedContent = contentRef.current.replace(
          /\[\[syncspace:ticket:[a-f\d]{24}\]\]/gi,
          '',
        )
        const existingSprints = new Set(
          [...cleanedContent.matchAll(/\[\[syncspace:sprint:([a-f\d]{24})\]\]/gi)]
            .map(([, id]) => id)
        )
        const unplacedSprints = loadedSprints.filter(sprint => !existingSprints.has(sprint._id))

        if (cleanedContent !== contentRef.current || unplacedSprints.length) {
          const currentContent = cleanedContent
          const separator = currentContent && !currentContent.endsWith('\n') ? '\n\n' : ''
          const nextContent = `${currentContent}${separator}${unplacedSprints.map(sprint => projectToken('sprint', sprint._id)).join('\n\n')}`
          contentRef.current = nextContent
          updateDocumentRef.current({ content: nextContent })
        }
      })
      .catch((err) => {
        if (!cancelled) setProjectError(err.response?.data?.message || 'Could not load project data')
      })
    return () => { cancelled = true }
  }, [activeDocument?._id])

  useEffect(() => {
    if (!focusTarget) return
    const textarea = textareaRefs.current[focusTarget.segmentIndex]
    if (textarea) {
      textarea.focus()
      textarea.setSelectionRange(focusTarget.position, focusTarget.position)
    }
    setFocusTarget(null)
  }, [focusTarget])

  const insertProjectReference = (type, item) => {
    if (!pendingCommand) return
    const blocks = parseContent(contentRef.current)
    const textBlock = blocks[pendingCommand.segmentIndex]
    if (!textBlock || textBlock.type !== 'text') return

    const before = textBlock.value.slice(0, pendingCommand.start)
    const after = textBlock.value.slice(pendingCommand.end)
    blocks.splice(
      pendingCommand.segmentIndex,
      1,
      { type: 'text', value: before },
      { type, id: item._id },
      { type: 'text', value: after },
    )
    const nextContent = serializeContent(blocks)
    contentRef.current = nextContent
    updateDocumentRef.current({ content: nextContent })
    setPendingCommand(null)
    setCommandMenu(null)
    setProjectError('')
    setFocusTarget({
      segmentIndex: pendingCommand.segmentIndex + 2,
      position: before.length,
    })
  }

  const createTicket = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      const sprintId = form.get('sprintId')
      const { data } = await axios.post(`/api/v2/document/${activeDocument._id}/sprints/${sprintId}/tickets`, {
        title: form.get('title'),
        description: form.get('description') || '',
        status: form.get('status'),
        priority: form.get('priority'),
      })
      setTickets(prev => [...prev, data.ticket].sort((a, b) => a.position - b.position || a.ticketNumber - b.ticketNumber))
      setTicketFormSprintId(null)
      setProjectError('')
    } catch (err) {
      setProjectError(err.response?.data?.message || 'Could not create ticket')
    }
  }

  const updateSprint = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const sprintId = form.get('sprintId')
    try {
      const { data } = await axios.patch(`/api/v2/document/${activeDocument._id}/sprints/${sprintId}`, {
        name: form.get('name'),
        goal: form.get('goal') || '',
        startDate: form.get('startDate'),
        endDate: form.get('endDate'),
        status: form.get('status'),
      })
      setSprints(prev => prev.map(sprint => sprint._id === sprintId ? { ...sprint, ...data.sprint } : sprint))
      setSprintEditingId(null)
      setProjectError('')
    } catch (err) {
      setProjectError(err.response?.data?.message || 'Could not update sprint')
    }
  }

  const updateTicketStatus = async (ticketId, status) => {
    try {
      const { data } = await axios.patch(`/api/v2/document/${activeDocument._id}/tickets/${ticketId}`, { status })
      setTickets(prev => prev.map(ticket => ticket._id === ticketId ? data.ticket : ticket))
    } catch (err) {
      setProjectError(err.response?.data?.message || 'Could not update ticket')
    }
  }

  const assignTicketToSprint = async (ticketId, sprintId) => {
    try {
      const { data } = await axios.patch(`/api/v2/document/${activeDocument._id}/tickets/${ticketId}`, { sprintId })
      setTickets(prev => prev.map(ticket => ticket._id === ticketId ? data.ticket : ticket))
    } catch (err) {
      setProjectError(err.response?.data?.message || 'Could not assign ticket to sprint')
    }
  }

  const deleteTicket = async (ticketId) => {
    try {
      await axios.delete(`/api/v2/document/${activeDocument._id}/tickets/${ticketId}`)
      setTickets(prev => prev.filter(ticket => ticket._id !== ticketId))
      const nextContent = contentRef.current.replace(
        new RegExp(`\\[\\[syncspace:ticket:${ticketId}\\]\\]`, 'gi'),
        '',
      )
      contentRef.current = nextContent
      updateDocumentRef.current({ content: nextContent })
    } catch (err) {
      setProjectError(err.response?.data?.message || 'Could not delete ticket')
    }
  }

  const createSprint = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      const { data } = await axios.post(`/api/v2/document/${activeDocument._id}/sprints`, {
        name: form.get('name'),
        goal: form.get('goal') || '',
        startDate: form.get('startDate'),
        endDate: form.get('endDate'),
      })
      setSprints(prev => [...prev, data.sprint].sort((a, b) => new Date(a.startDate) - new Date(b.startDate)))
      insertProjectReference('sprint', data.sprint)
    } catch (err) {
      setProjectError(err.response?.data?.message || 'Could not create sprint')
    }
  }

  const findSlashCommand = (event, segmentIndex) => {
    const textarea = event.currentTarget
    const caret = textarea.selectionStart
    const precedingText = textarea.value.slice(0, caret)
    const start = precedingText.lastIndexOf('/')
    if (start < 0 || (start > 0 && !/\s/.test(precedingText[start - 1]))) {
      setCommandMenu(null)
      return
    }

    const query = precedingText.slice(start + 1)
    if (/[\s/]/.test(query)) {
      setCommandMenu(null)
      return
    }

    setCommandMenu({
      segmentIndex,
      start,
      end: caret,
      query,
      position: getCaretPoint(textarea, caret),
    })
    setActiveCommandIndex(0)
  }

  const chooseCommand = (command) => {
    if (!commandMenu) return
    setPendingCommand({ ...commandMenu, type: command.type })
    setCommandMenu(null)
    setProjectError('')
  }

  const parsedContent = parseContent(activeDocument.content || '')
  const visibleCommands = commands.filter(command => command.label.toLowerCase().includes(commandMenu?.query.toLowerCase() || ''))
  const contentSegments = parsedContent.map((block, segmentIndex) => {
    if (block.type === 'text') {
      const textarea = (value, key, blockReadOnly = false) => (
        <textarea
          key={key}
          ref={element => { if (element) textareaRefs.current[segmentIndex] = element }}
          data-editor-text={segmentIndex}
          className="document-content"
          value={value}
          readOnly={readOnly || blockReadOnly}
          onChange={event => {
            const blocks = parseContent(contentRef.current)
            if (blocks[segmentIndex]?.type !== 'text') return
            blocks[segmentIndex] = { ...blocks[segmentIndex], value: event.target.value }
            const nextContent = serializeContent(blocks)
            contentRef.current = nextContent
            onUpdateDocument({ content: nextContent })
            event.target.style.height = 'auto'
            event.target.style.height = `${event.target.scrollHeight}px`
            findSlashCommand(event, segmentIndex)
          }}
          onKeyDown={event => {
            if (readOnly || !commandMenu || commandMenu.segmentIndex !== segmentIndex) return
            if (event.key === 'Escape') {
              setCommandMenu(null)
            } else if (visibleCommands.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
              event.preventDefault()
              const direction = event.key === 'ArrowDown' ? 1 : -1
              setActiveCommandIndex(index => (
                (index + direction + visibleCommands.length) % visibleCommands.length
              ))
            } else if (event.key === 'Enter' && visibleCommands.length) {
              event.preventDefault()
              chooseCommand(visibleCommands[activeCommandIndex] || visibleCommands[0])
            }
          }}
          placeholder={segmentIndex === 0 ? "Type '/' for commands" : ''}
          style={{ minHeight: parsedContent.length === 1 && !value ? 220 : 40 }}
        />
      )

      if (!readOnly && pendingCommand?.segmentIndex === segmentIndex) {
        const before = block.value.slice(0, pendingCommand.start)
        const after = block.value.slice(pendingCommand.end)
        return (
          <Fragment key={`text-${segmentIndex}`}>
            {textarea(before, `before-${segmentIndex}`, true)}
            <form className="project-form sprint-form" onSubmit={createSprint}>
              <input name="name" placeholder="Sprint name" required autoFocus />
              <input name="goal" placeholder="Sprint goal" />
              <label>Start<input type="date" name="startDate" required /></label>
              <label>End<input type="date" name="endDate" required /></label>
              <div className="project-form-actions">
                <button type="button" className="secondary-button" onClick={() => setPendingCommand(null)}>Cancel</button>
                <button className="primary-button">Create sprint</button>
              </div>
            </form>
            {textarea(after, `after-${segmentIndex}`, true)}
          </Fragment>
        )
      }

      return (
        <Fragment key={`text-${segmentIndex}`}>
          {textarea(block.value, `content-${segmentIndex}`, Boolean(pendingCommand))}
          {!readOnly && commandMenu?.segmentIndex === segmentIndex && visibleCommands.length > 0 && (
            <div className="slash-command-menu" style={{ left: commandMenu.position.left, top: commandMenu.position.top }}>
              {visibleCommands.map((command, index) => (
                <button
                  type="button"
                  key={command.type}
                  className={index === activeCommandIndex ? 'active' : ''}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => chooseCommand(command)}
                >
                  <span className="slash-command-icon">/</span>
                  <span><strong>{command.label}</strong><small>{command.description}</small></span>
                </button>
              ))}
            </div>
          )}
        </Fragment>
      )
    }

    if (block.type === 'sprint') {
      const sprint = sprints.find(item => item._id === block.id)
      const sprintTickets = tickets.filter(ticket => ticket.sprintId === block.id)
      return (
        <section className="sprint-block" key={`sprint-${block.id}`}>
          <div className="document-project-card sprint-card">
            <div className="project-card-icon"><Icon name="calendar" size={16} /></div>
            <div className="project-card-copy">
              <strong>{sprint?.name || 'Sprint unavailable'}</strong>
              {sprint && <small>{sprint.goal || `${sprintTickets.length} tickets`}</small>}
            </div>
            {sprint && <span className="project-card-badge">{sprint.status}</span>}
            {sprint && !readOnly && (
              <div className="sprint-card-actions">
                <button type="button" className="secondary-button" onClick={() => {
                  setSprintEditingId(sprintEditingId === sprint._id ? null : sprint._id)
                  setTicketFormSprintId(null)
                }}>Edit sprint</button>
                <button type="button" className="primary-button" disabled={sprint.status === 'completed'} onClick={() => {
                  setTicketFormSprintId(ticketFormSprintId === sprint._id ? null : sprint._id)
                  setSprintEditingId(null)
                }}>Add ticket</button>
              </div>
            )}
          </div>
          {sprint && !readOnly && sprintEditingId === sprint._id && (
            <form className="project-form sprint-form sprint-edit-form" onSubmit={updateSprint}>
              <input type="hidden" name="sprintId" value={sprint._id} />
              <input name="name" aria-label="Sprint name" placeholder="Sprint name" defaultValue={sprint.name} required />
              <input name="goal" aria-label="Sprint goal" placeholder="Sprint goal" defaultValue={sprint.goal} />
              <label>Start<input type="date" name="startDate" defaultValue={new Date(sprint.startDate).toISOString().slice(0, 10)} required /></label>
              <label>End<input type="date" name="endDate" defaultValue={new Date(sprint.endDate).toISOString().slice(0, 10)} required /></label>
              <select name="status" aria-label="Sprint status" defaultValue={sprint.status}>
                <option value="planned">Planned</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
              <div className="project-form-actions">
                <button type="button" className="secondary-button" onClick={() => setSprintEditingId(null)}>Cancel</button>
                <button className="primary-button">Save changes</button>
              </div>
            </form>
          )}
          {sprint && !readOnly && ticketFormSprintId === sprint._id && (
            <form className="project-form ticket-form sprint-ticket-form" onSubmit={createTicket}>
              <input type="hidden" name="sprintId" value={sprint._id} />
              <input name="title" placeholder="Ticket title" required autoFocus />
              <input name="description" placeholder="Description" />
              <select name="status" defaultValue="todo" aria-label="Ticket status">
                <option value="backlog">Backlog</option>
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="in_review">In review</option>
                <option value="done">Done</option>
              </select>
              <select name="priority" defaultValue="medium" aria-label="Ticket priority">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
              <div className="project-form-actions">
                <button type="button" className="secondary-button" onClick={() => setTicketFormSprintId(null)}>Cancel</button>
                <button className="primary-button">Create ticket</button>
              </div>
            </form>
          )}
          <div className="sprint-ticket-list">
            {sprintTickets.map(ticket => (
              <div className="document-project-card ticket-card" key={ticket._id}>
                <span className={`ticket-priority priority-${ticket.priority}`}>{ticket.priority}</span>
                <div className="project-card-copy">
                  <strong>{`SYNC-${ticket.ticketNumber} · ${ticket.title}`}</strong>
                  {ticket.description && <small>{ticket.description}</small>}
                </div>
                <select
                  value={ticket.status}
                  aria-label={`Status for ${ticket.title}`}
                  disabled={readOnly}
                  onChange={event => updateTicketStatus(ticket._id, event.target.value)}
                >
                  <option value="backlog">Backlog</option>
                  <option value="todo">To do</option>
                  <option value="in_progress">In progress</option>
                  <option value="in_review">In review</option>
                  <option value="done">Done</option>
                </select>
                {!readOnly && (
                  <button className="icon-button" type="button" title="Delete ticket" onClick={() => deleteTicket(ticket._id)}>
                    <Icon name="trash" size={15} />
                  </button>
                )}
              </div>
            ))}
            {sprint && sprintTickets.length === 0 && <div className="sprint-empty-tickets">No tickets in this sprint yet.</div>}
          </div>
        </section>
      )
    }

    return null
  })

  return (
    <>
      <header className="topbar">
        <div className="breadcrumbs"><span>{activeWorkspace?.workspacename}</span><Icon name="chevron" size={14}/><span>{activeDocument.title || 'Untitled'}</span></div>
        <div className="topbar-actions">
          <div className="presence"><Avatar name={user.name} size="sm"/></div>
          {!readOnly && <button className="text-button" onClick={onOpenMembers}>Share</button>}
          <button className="icon-button" onClick={onOpenAI} title="Ask SyncSpace AI"><Icon name="sparkles"/></button>
          {!readOnly && <button className="icon-button" onClick={onOpenPageActions}><Icon name="dots"/></button>}
        </div>
      </header>
      <article className="document-page">
        {readOnly && (
          <div className="viewer-notice" role="status">
            {isViewer ? "You are a viewer. You can't modify documents." : "You don't have permission to modify documents."}
          </div>
        )}
        <input className="document-title" readOnly={readOnly} value={activeDocument.title || ''} onChange={event => onUpdateDocument({ title: event.target.value })} placeholder="Untitled" />
        {projectError && <div className="form-error project-editor-error">{projectError}</div>}
        <div className="document-content-sheet">
          {contentSegments}
          {tickets.some(ticket => !ticket.sprintId) && (
            <section className="legacy-ticket-section">
              <strong>Tickets needing a sprint</strong>
              <p>These existing tickets are not assigned to a sprint yet.</p>
              {tickets.filter(ticket => !ticket.sprintId).map(ticket => (
                <div className="document-project-card ticket-card" key={ticket._id}>
                  <span className={`ticket-priority priority-${ticket.priority}`}>{ticket.priority}</span>
                  <div className="project-card-copy">
                    <strong>{`SYNC-${ticket.ticketNumber} · ${ticket.title}`}</strong>
                    {ticket.description && <small>{ticket.description}</small>}
                  </div>
                  <select
                    value=""
                    aria-label={`Assign ${ticket.title} to a sprint`}
                    disabled={readOnly}
                    onChange={event => assignTicketToSprint(ticket._id, event.target.value)}
                  >
                    <option value="" disabled>Assign to sprint</option>
                    {sprints.filter(sprint => sprint.status !== 'completed').map(sprint => (
                      <option key={sprint._id} value={sprint._id}>{sprint.name}</option>
                    ))}
                  </select>
                  {!readOnly && (
                    <button className="icon-button" type="button" title="Delete ticket" onClick={() => deleteTicket(ticket._id)}>
                      <Icon name="trash" size={15} />
                    </button>
                  )}
                </div>
              ))}
            </section>
          )}
        </div>
        <div className="page-hint"><span>Saved</span><span>·</span><span>{(activeDocument.content || '').replace(new RegExp(projectTokenPattern.source, 'gi'), '').split(/\s+/).filter(Boolean).length} words</span></div>
      </article>
    </>
  )
}
