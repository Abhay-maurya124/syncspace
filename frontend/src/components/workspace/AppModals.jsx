import { useState } from 'react'
import Avatar from '../common/Avatar'
import Icon from '../common/Icon'
import Modal from '../common/Modal'

export default function AppModals({
  modal,
  user,
  workspace,
  workspaceMembers,
  workspaceOwnerId,
  membersWorkspaceId,
  membersLoading,
  onClose,
  onCreateWorkspace,
  onAddMember,
  onRemoveMember,
  onCopyLink,
  onDeleteDocument,
  onLogout,
}) {
  const [confirmRemovalId, setConfirmRemovalId] = useState(null)
  const [removingMemberId, setRemovingMemberId] = useState(null)
  const visibleMembers = membersWorkspaceId === workspace?._id ? workspaceMembers : []
  const currentMember = visibleMembers.find(member => (
    (member.userId?._id || member.userId) === user.id
  ))
  const canManageMembers = currentMember?.role === 'Admin' || (
    membersWorkspaceId === workspace?._id && workspaceOwnerId === user.id
  )

  const removeMember = async (member, memberId) => {
    setRemovingMemberId(memberId)
    await onRemoveMember(member)
    setRemovingMemberId(null)
    setConfirmRemovalId(null)
  }

  return (
    <>
      {modal === 'workspace' && (
        <Modal title="Create a workspace" onClose={onClose}>
          <form className="modal-form" onSubmit={onCreateWorkspace}>
            <label>Workspace name<input name="name" placeholder="Acme team" required /></label>
            <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button">Create workspace</button></div>
          </form>
        </Modal>
      )}
      {modal === 'members' && (
        <Modal title="Workspace members" onClose={onClose}>
          <div className="workspace-members">
            <div className="workspace-members-heading">
              <strong>{workspace?.workspacename || 'Workspace'}</strong>
              <span>{visibleMembers.length} {visibleMembers.length === 1 ? 'member' : 'members'}</span>
            </div>
            {membersLoading ? (
              <p className="members-empty">Loading members...</p>
            ) : visibleMembers.length ? (
              <div className="workspace-member-list">
                {visibleMembers.map(member => {
                  const memberId = member.userId?._id || member.userId
                  const isOwner = memberId === workspaceOwnerId
                  const canRemove = canManageMembers && !isOwner && memberId !== user.id
                  return (
                    <div className="workspace-member-row" key={memberId}>
                      <Avatar name={member.userId?.name || 'Unknown member'} size="sm" />
                      <div className="workspace-member-details">
                        <strong>{member.userId?.name || 'Unknown member'}</strong>
                        <small>{member.userId?.email || 'No email available'}</small>
                      </div>
                      <span className="workspace-member-role">{isOwner ? 'Owner' : member.role}</span>
                      {canRemove && (confirmRemovalId === memberId ? (
                        <div className="member-remove-confirm">
                          <button type="button" className="text-button" onClick={() => setConfirmRemovalId(null)}>Cancel</button>
                          <button
                            type="button"
                            className="member-remove-button"
                            disabled={removingMemberId === memberId}
                            onClick={() => removeMember(member, memberId)}
                          >
                            {removingMemberId === memberId ? 'Removing...' : 'Confirm'}
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="member-remove-button" onClick={() => setConfirmRemovalId(memberId)}>Remove</button>
                      ))}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="members-empty">No members found.</p>
            )}
            {!canManageMembers && <p className="members-permission-note">Only workspace admins can add or remove members.</p>}
          </div>
          {canManageMembers ? (
            <form className="modal-form workspace-invite-form" onSubmit={onAddMember}>
              <label>Email address<input type="email" name="email" placeholder="teammate@company.com" required /></label>
              <label>Role<select name="role" defaultValue="Editor"><option value="Editor">Editor</option><option value="Viewer">Viewer</option><option value="Admin">Admin</option></select></label>
              <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Done</button><button className="primary-button">Invite</button></div>
            </form>
          ) : (
            <div className="member-list-footer"><button type="button" className="secondary-button" onClick={onClose}>Done</button></div>
          )}
        </Modal>
      )}
      {modal === 'page' && (
        <Modal title="Page actions" onClose={onClose}>
          <div className="page-actions">
            <button onClick={onCopyLink}><Icon name="copy"/>Copy link</button>
            <button onClick={onDeleteDocument}><Icon name="trash"/>Move to trash</button>
          </div>
        </Modal>
      )}
      {modal === 'settings' && (
        <Modal title="Settings" onClose={onClose}>
          <div className="settings-profile"><Avatar name={user.name} size="lg"/><div><strong>{user.name}</strong><small>{user.email}</small></div></div>
          <button className="danger-button" onClick={onLogout}><Icon name="logout"/>Log out</button>
        </Modal>
      )}
    </>
  )
}
