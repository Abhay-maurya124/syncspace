import Icon from '../common/Icon'

const suggestedActions = ['Summarize', 'Improve writing', 'Create action items']

export default function AiPanel({ prompt, answer, onPromptChange, onClose, onRun }) {
  return (
    <aside className="ai-panel">
      <div className="ai-header"><div><span className="ai-mark"><Icon name="sparkles" size={16}/></span><strong>SyncSpace AI</strong></div><button className="icon-button" onClick={onClose}>×</button></div>
      <div className="ai-content">
        <div className="ai-greeting"><div className="ai-mark large"><Icon name="sparkles"/></div><h3>How can I help?</h3><p>Ask a question or turn your ideas into action.</p></div>
        <div className="ai-actions">
          {suggestedActions.map(action => <button key={action} onClick={() => onRun(action)}>{action}</button>)}
        </div>
        {answer && <div className="ai-answer">{answer}</div>}
      </div>
      <form className="ai-input" onSubmit={event => { event.preventDefault(); onRun(prompt || 'Help me with this') }}>
        <textarea value={prompt} onChange={event => onPromptChange(event.target.value)} placeholder="Ask anything..." />
        <button type="submit" aria-label="Send">↑</button>
      </form>
    </aside>
  )
}
