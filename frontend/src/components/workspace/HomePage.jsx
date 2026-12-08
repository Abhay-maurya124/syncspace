import Avatar from '../common/Avatar'
import Icon from '../common/Icon'

export default function HomePage({ user, activeWorkspace, documents, canEditWorkspace, onCreateDocument, onOpenWorkspace, onOpenAI, onDocumentSelect }) {
  return (
    <>
      <header className="topbar home-topbar">
        <div className="breadcrumbs"><span>Home</span></div>
        <div className="topbar-actions">
          <button className="icon-button"><Icon name="search"/></button>
          <button className="icon-button"><Icon name="bell"/></button>
          <Avatar name={user.name} size="sm"/>
        </div>
      </header>
      <section className="home-content">
        <div className="home-heading"><div><p>Good morning, {user.name?.split(' ')[0]}</p><h1>Welcome to {activeWorkspace?.workspacename || 'SyncSpace'}</h1></div><button className="icon-button"><Icon name="dots"/></button></div>
        <div className="quick-actions">
          <button disabled={!canEditWorkspace} onClick={onCreateDocument}><span className="quick-icon"><Icon name="document"/></span><div><strong>New page</strong><small>{canEditWorkspace ? 'Start with a blank page' : 'Viewers cannot create pages'}</small></div></button>
          <button onClick={onOpenWorkspace}><span className="quick-icon"><Icon name="people"/></span><div><strong>Create workspace</strong><small>Organize your team</small></div></button>
          <button onClick={onOpenAI}><span className="quick-icon ai"><Icon name="sparkles"/></span><div><strong>Ask SyncSpace AI</strong><small>Write, plan or summarize</small></div></button>
        </div>
        <div className="home-section">
          <div className="home-section-header"><h2>Recently edited</h2><button disabled={!canEditWorkspace} onClick={onCreateDocument}><Icon name="plus" size={15}/> New</button></div>
          {documents.length ? (
            <div className="document-grid">
              {documents.map(doc => (
                <button className="document-card" key={doc._id} onClick={() => onDocumentSelect(doc)}>
                  <div className="document-card-icon"><Icon name="document" size={20}/></div>
                  <strong>{doc.title || 'Untitled'}</strong>
                  <small>Edited recently</small>
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-state"><div className="empty-icon"><Icon name="document" size={24}/></div><h3>No pages yet</h3><p>{canEditWorkspace ? 'Create your first page and turn this workspace into a shared knowledge base.' : 'You can view this workspace, but only editors can create pages.'}</p>{canEditWorkspace && <button className="primary-button" onClick={onCreateDocument}><Icon name="plus" size={16}/> Create a page</button>}</div>
          )}
        </div>
      </section>
    </>
  )
}
