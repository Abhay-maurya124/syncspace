import Avatar from '../common/Avatar'
import Icon from '../common/Icon'

export default function Sidebar({
  user,
  workspaces,
  activeWorkspace,
  documents,
  activeDocument,
  canEditWorkspace,
  collapsed,
  onCollapse,
  onWorkspaceChange,
  onDocumentSelect,
  onCreateDocument,
  onOpenAI,
  onOpenModal,
}) {
  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-top">
        <button className="workspace-switcher" onClick={() => onOpenModal('workspace')}>
          <Avatar name={activeWorkspace?.workspacename || user.name} size="sm" />
          {!collapsed && <><div className="switcher-copy"><strong>{activeWorkspace?.workspacename || 'Personal'}</strong><small>{user.name}</small></div><Icon name="chevronDown" size={14}/></>}
        </button>
        {!collapsed && <button className="icon-button sidebar-collapse" onClick={() => onCollapse(true)} title="Collapse sidebar">‹</button>}
      </div>

      {!collapsed && (
        <>
          <nav className="sidebar-nav">
            <button className="nav-item"><Icon name="search" /><span>Search</span><kbd>⌘ K</kbd></button>
            <button className="nav-item" onClick={() => onDocumentSelect(null)}><Icon name="home" /><span>Home</span></button>
            <button className="nav-item" onClick={onOpenAI}><Icon name="sparkles" /><span>SyncSpace AI</span></button>
          </nav>
          <div className="sidebar-section">
            <div className="section-label"><span>Private</span><button disabled={!canEditWorkspace} onClick={onCreateDocument} title={canEditWorkspace ? 'New page' : 'Viewers cannot create pages'}><Icon name="plus" size={15}/></button></div>
            <button className="nav-item"><Icon name="clock" /><span>Recent</span></button>
            {documents.slice(0, 6).map(doc => (
              <button key={doc._id} className={`nav-item document-link ${activeDocument?._id === doc._id ? 'active' : ''}`} onClick={() => onDocumentSelect(doc)}>
                <Icon name="document" /><span>{doc.title || 'Untitled'}</span>
              </button>
            ))}
          </div>
          {workspaces.length > 1 && (
            <div className="sidebar-section">
              <div className="section-label"><span>Workspaces</span></div>
              {workspaces.map(workspace => (
                <button key={workspace._id} className={`nav-item ${activeWorkspace?._id === workspace._id ? 'active' : ''}`} onClick={() => onWorkspaceChange(workspace)}>
                  <span className="workspace-dot">{workspace.workspacename?.[0]?.toUpperCase()}</span><span>{workspace.workspacename}</span>
                </button>
              ))}
            </div>
          )}
          <div className="sidebar-bottom">
            <button className="nav-item" onClick={() => onOpenModal('members')}><Icon name="people" /><span>Invite members</span></button>
            <button className="nav-item" onClick={() => onOpenModal('settings')}><Icon name="settings" /><span>Settings</span></button>
          </div>
        </>
      )}
      {collapsed && (
        <div className="collapsed-actions">
          <button className="icon-button" onClick={() => onCollapse(false)} title="Expand sidebar">›</button>
          <button className="icon-button" disabled={!canEditWorkspace} onClick={onCreateDocument} title={canEditWorkspace ? 'New page' : 'Viewers cannot create pages'}><Icon name="plus"/></button>
          <button className="icon-button" onClick={onOpenAI}><Icon name="sparkles"/></button>
        </div>
      )}
    </aside>
  )
}
