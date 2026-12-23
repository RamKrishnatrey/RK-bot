import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Bot, BrainCircuit, Code2, Cpu, FolderOpen, GitBranch, LayoutDashboard, Network, Plus, Send, Settings2, Workflow, Zap, ChevronDown, LoaderCircle, MessageSquare, Database } from "lucide-react";

type Model = { name: string; size?: number; details?: { parameter_size?: string; family?: string } };
type ModelResponse = { connected: boolean; models: Model[]; message?: string; default_model?: string | null };
type Message = { id?: string; role: "user" | "assistant"; content: string; model?: string | null; created_at?: string };
type Conversation = { id: string; title: string; mode: "chat" | "developer"; updated_at: string; last_message?: string };
const API = "http://127.0.0.1:8765";
const nav = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Chat", icon: Bot },
  { label: "Developer", icon: Code2 },
  { label: "Projects", icon: FolderOpen },
  { label: "Automations", icon: Workflow },
  { label: "Models", icon: BrainCircuit },
  { label: "Connections", icon: Network },
  { label: "Monitoring", icon: Activity },
  { label: "Memory", icon: Database }
];

export default function App() {
  const [page, setPage] = useState("Overview");
  const [backendOnline, setBackendOnline] = useState(false);
  const [ollamaOnline, setOllamaOnline] = useState(false);
  const [models, setModels] = useState<Model[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [memoryNodes, setMemoryNodes] = useState<Array<{id:string;scope:string;scope_key:string;kind:string;content:string;source:string}>>([]);
  const [memoryDraft, setMemoryDraft] = useState("");
  const [memoryScope, setMemoryScope] = useState("global");
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      try {
        const response = await fetch(`${API}/api/models`, { cache: "no-store" });
        if (!response.ok) throw new Error("Backend unavailable");
        const data = await response.json() as ModelResponse;
        if (!alive) return;
        setBackendOnline(true);
        setOllamaOnline(data.connected);
        setModels(data.models ?? []);
        setSelectedModel(current => current || data.default_model || (data.models?.some(model => model.name === "gpt-oss:20b") ? "gpt-oss:20b" : data.models?.[0]?.name) || "");
      } catch {
        if (!alive) return;
        setBackendOnline(false);
        setOllamaOnline(false);
        setModels([]);
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);

  const loadConversations = async () => {
    try {
      const response = await fetch(`${API}/api/conversations`);
      if (response.ok) {
        const data = await response.json();
        setConversations(data.conversations ?? []);
      }
    } catch { /* conversation history remains available on next refresh */ }
  };

  useEffect(() => { void loadConversations(); }, []);
  useEffect(() => {
    if (page !== "Memory") return;
    fetch(`${API}/api/memory`).then(r => r.json()).then(data => setMemoryNodes(data.nodes ?? [])).catch(() => setMemoryNodes([]));
  }, [page]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, sending]);

  async function startNewConversation() {
    setPage("Chat");
    setMessages([]);
    setError("");
    setActiveConversationId(null);
  }

  async function openConversation(id: string) {
    try {
      const response = await fetch(`${API}/api/conversations/${id}/messages`);
      if (!response.ok) throw new Error("Could not load this conversation.");
      const data = await response.json();
      setActiveConversationId(id);
      setMessages(data.messages ?? []);
      setPage("Chat");
      setError("");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load conversation."); }
  }

  async function renameConversation(id: string, currentTitle: string) {
    const title = window.prompt("Rename conversation", currentTitle);
    if (!title?.trim()) return;
    await fetch(`${API}/api/conversations/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: title.trim() })
    });
    await loadConversations();
  }

  async function addMemoryNode(event: FormEvent) {
    event.preventDefault();
    if (!memoryDraft.trim()) return;
    const response = await fetch(`${API}/api/memory`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: memoryDraft.trim(), scope: memoryScope, scope_key: memoryScope === "model" ? selectedModel : "" })
    });
    if (response.ok) {
      setMemoryDraft("");
      const data = await fetch(`${API}/api/memory`).then(r => r.json());
      setMemoryNodes(data.nodes ?? []);
    }
  }

  async function deleteMemoryNode(id: string) {
    await fetch(`${API}/api/memory/${id}`, { method: "DELETE" });
    setMemoryNodes(nodes => nodes.filter(node => node.id !== id));
  }

  async function removeConversation(id: string) {
    if (!window.confirm("Delete this conversation permanently?")) return;
    await fetch(`${API}/api/conversations/${id}`, { method: "DELETE" });
    if (activeConversationId === id) { setActiveConversationId(null); setMessages([]); }
    await loadConversations();
  }

  const modelSize = useMemo(() => (bytes?: number) => {
    if (!bytes) return "Size unavailable";
    return `${(bytes / (1024 ** 3)).toFixed(1)} GB`;
  }, []);

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const text = prompt.trim();
    if (!text || sending) return;
    if (!backendOnline || !ollamaOnline) {
      setError("RKbot backend or Ollama is offline. Start the backend and check Ollama.");
      return;
    }
    if (!selectedModel) {
      setError("Choose an installed model first.");
      return;
    }
    const next: Message[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setPrompt("");
    const composerInput = document.querySelector<HTMLTextAreaElement>(".composer textarea");
    if (composerInput) composerInput.style.height = "auto";
    setSending(true);
    setError("");
    try {
      let conversationId = activeConversationId;
      if (!conversationId) {
        const createResponse = await fetch(`${API}/api/conversations`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: text.slice(0, 52), mode: "chat" })
        });
        if (!createResponse.ok) throw new Error("Could not create conversation.");
        const created = await createResponse.json();
        conversationId = created.id;
        setActiveConversationId(conversationId);
      }
      const response = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: selectedModel, messages: next, conversation_id: conversationId })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "The model request failed.");
      setMessages([...next, { role: "assistant", content: data.message?.content ?? "(The model returned an empty response.)", model: data.model ?? selectedModel }]);
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach the selected model.");
    } finally {
      setSending(false);
    }
  }

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">RK</div><div><b>RKbot</b><small>PERSONAL AI WORKSTATION</small></div></div>
      <button className="new-chat" onClick={() => { void startNewConversation(); }}><Plus size={16}/> New conversation</button>
      <div className="nav-label">WORKSPACE</div>
      {nav.map(({label,icon:Icon}) => <button key={label} onClick={() => setPage(label)} className={page === label ? "nav-item active" : "nav-item"}><Icon size={17}/>{label}</button>)}
      <div className="nav-label">RECENT CHATS</div>
      <div className="conversation-list">
        {conversations.slice(0, 10).map(conversation => <div className={activeConversationId === conversation.id ? "conversation-entry selected" : "conversation-entry"} key={conversation.id}>
          <button className="conversation-open" onClick={() => void openConversation(conversation.id)} title={conversation.title}>{conversation.title}</button>
          <div className="conversation-actions"><button title="Rename" onClick={() => void renameConversation(conversation.id, conversation.title)}>···</button><button title="Delete" onClick={() => void removeConversation(conversation.id)}>×</button></div>
        </div>)}
        {!conversations.length && <div className="conversation-empty">Your conversations will appear here.</div>}
      </div>
      <div className="sidebar-bottom"><button onClick={() => setPage("Settings")} className={page === "Settings" ? "nav-item active" : "nav-item"}><Settings2 size={17}/> Settings</button><div className="local-status"><span/> Local workspace</div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span className="muted">WORKSPACE</span><span className="slash">/</span> {page}</div><div className="top-actions"><span className="status"><i className={ollamaOnline ? "online-dot" : ""}/> {ollamaOnline ? "Ollama connected" : "Ollama disconnected"}</span><div className="avatar">RK</div></div></header>
      {page === "Chat" ? <section className="chat-page">
        <div className="chat-heading"><div><div className="eyebrow">LOCAL INFERENCE</div><h1>Chat</h1><p>Talk directly to your Ollama models. Your conversations stay on this device.</p></div>
          <label className="model-picker"><span>MODEL</span><select value={selectedModel} onChange={e => setSelectedModel(e.target.value)} disabled={!models.length}>{models.length ? models.map(model => <option key={model.name} value={model.name}>{model.name}</option>) : <option>No models detected</option>}</select><ChevronDown size={14}/></label>
        </div>
        <div className="chat-statusline"><span className={backendOnline ? "status-led good" : "status-led"}/>{backendOnline ? "Backend online" : "Backend offline"}<span className="status-separator">·</span><span className={ollamaOnline ? "status-led good" : "status-led"}/>{ollamaOnline ? `${models.length} local models available` : "Ollama unavailable"}</div>
        <div className="chat-transcript">
          {messages.length === 0 && <div className="chat-empty"><div className="chat-empty-icon"><MessageSquare size={24}/></div><h2>Start a conversation</h2><p>Choose a model above and send your first message.</p><div className="suggestions"><button onClick={() => setPrompt("Explain how you work and what you can help me with.")}>Introduce yourself</button><button onClick={() => setPrompt("Help me plan a Python project.")}>Plan a project</button><button onClick={() => setPrompt("Explain a difficult concept simply.")}>Explain a concept</button></div></div>}
          {messages.map((message, index) => <div key={index} className={`chat-message ${message.role}`}><div className="message-avatar">{message.role === "assistant" ? "RK" : "YOU"}</div><div className="message-body"><div className="message-role">{message.role === "assistant" ? (message.model || selectedModel) : "YOU"}</div><p>{message.content}</p></div></div>)}
          {sending && <div className="chat-message assistant"><div className="message-avatar">RK</div><div className="message-body"><div className="message-role">{selectedModel}</div><p className="thinking"><LoaderCircle size={15}/> Thinking… first response may take a little while while the model loads.</p></div></div>}
          <div ref={chatEnd}/>
        </div>
        {error && <div className="chat-error">{error}</div>}
        <form className="composer" onSubmit={sendMessage}><textarea value={prompt} onChange={e => { setPrompt(e.target.value); e.currentTarget.style.height = "auto"; e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 180)}px`; }} placeholder={ollamaOnline ? "Message your local model…" : "Waiting for backend and Ollama…"} rows={2} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(); } }} disabled={sending}/><button type="submit" disabled={sending || !prompt.trim() || !ollamaOnline} aria-label="Send message"><Send size={17}/></button><div className="composer-hint">Enter to send · Shift + Enter for new line · Runs locally through Ollama</div></form>
      </section> : page === "Memory" ? <section className="content">
        <div className="welcome"><div><div className="eyebrow">SHARED INTELLIGENCE GRAPH</div><h1>Memory.</h1><p>One central memory shared by every model, with optional model-specific notes.</p></div></div>
        <div className="memory-overview">
          <div className="memory-stat"><span>GLOBAL MEMORY</span><strong>{memoryNodes.filter(n => n.scope === "global").length}</strong><small>Shared across all models</small></div>
          <div className="memory-stat"><span>MODEL OVERLAYS</span><strong>{memoryNodes.filter(n => n.scope === "model").length}</strong><small>Additional model-specific context</small></div>
          <div className="memory-stat"><span>PROJECT MEMORY</span><strong>{memoryNodes.filter(n => n.scope === "project").length}</strong><small>Project-specific context</small></div>
        </div>
        <div className="panel memory-add-panel"><div className="panel-title"><h3>Add a memory</h3><span>LOCAL SQLITE</span></div><form className="memory-form" onSubmit={addMemoryNode}><select value={memoryScope} onChange={e => setMemoryScope(e.target.value)}><option value="global">Global — all models</option><option value="model">Selected model only</option><option value="project">Project memory (foundation)</option></select><textarea value={memoryDraft} onChange={e => setMemoryDraft(e.target.value)} placeholder="Example: I prefer explanations with practical examples…" rows={3}/><button className="primary" type="submit" disabled={!memoryDraft.trim()}>Save memory</button></form></div>
        <div className="section-heading"><div><h2>Memory nodes</h2><p>Saved context is stored locally and supplied to models when chatting.</p></div><span className="live-tag">GRAPH FOUNDATION</span></div>
        <div className="memory-list">{memoryNodes.map(node => <div className="memory-node" key={node.id}><div><span className="memory-scope">{node.scope}{node.scope === "model" ? ` · ${node.scope_key}` : ""}</span><p>{node.content}</p><small>{node.kind} · {node.source}</small></div><button onClick={() => void deleteMemoryNode(node.id)} title="Delete memory">×</button></div>)}{!memoryNodes.length && <div className="panel memory-empty"><Database size={23}/><b>Your central memory is empty.</b><span>Add a fact or preference. Every model will receive global memories.</span></div>}</div>
        <div className="graphify-note"><b>Graphify integration planned</b><span>Project code relationships will be imported into this memory graph. The interactive 3D graph explorer is a later visual layer.</span></div>
      </section> : page === "Models" ? <section className="content"><div className="welcome"><div><div className="eyebrow">LOCAL MODEL LIBRARY</div><h1>Your models.</h1><p>Models discovered from your local Ollama installation.</p></div></div><div className="models-grid">{models.map(model => <div className="model-card" key={model.name}><div className="model-card-icon"><BrainCircuit size={18}/></div><b>{model.name}</b><span>{model.details?.parameter_size ?? model.details?.family ?? "Ollama model"}</span><small>{modelSize(model.size)}</small><button onClick={() => { setSelectedModel(model.name); setPage("Chat"); }}>Chat with model <span>↗</span></button></div>)}</div>{!models.length && <div className="panel">No models detected. Check the backend and Ollama connection.</div>}</section> : page === "Overview" ? <section className="content">
        <div className="welcome"><div><div className="eyebrow">YOUR LOCAL AI WORKSPACE</div><h1>Welcome to RKbot.</h1><p>Your models, agents and automations — in one place.</p></div><button className="primary" onClick={() => setPage("Chat")}><Plus size={16}/> New task</button></div>
        <div className="quick-grid"><button className="quick-card" onClick={() => setPage("Chat")}><div className="quick-icon"><Bot/></div><b>Start a conversation</b><span>Ask your local AI assistant anything.</span></button><button className="quick-card" onClick={() => setPage("Developer")}><div className="quick-icon"><Code2/></div><b>Open developer mode</b><span>Work on a project with your coding agent.</span></button><button className="quick-card" onClick={() => setPage("Automations")}><div className="quick-icon"><Workflow/></div><b>Manage automations</b><span>Build and supervise workflows.</span></button></div>
        <div className="section-heading"><div><h2>System overview</h2><p>Live status from your local services.</p></div><span className="live-tag"><i/> {backendOnline ? "BACKEND ONLINE" : "WAITING FOR BACKEND"}</span></div>
        <div className="stats-grid"><div className="stat-card"><div className="stat-top"><span>MODEL RUNTIME</span><Cpu size={17}/></div><strong>Ollama</strong><small>{ollamaOnline ? "Connected on this device" : backendOnline ? "Ollama is not reachable" : "Waiting for backend"}</small></div><div className="stat-card"><div className="stat-top"><span>LOCAL MODELS</span><BrainCircuit size={17}/></div><strong>{ollamaOnline ? models.length : "—"}</strong><small>{ollamaOnline ? "Installed models discovered" : "Waiting for model discovery"}</small></div><div className="stat-card"><div className="stat-top"><span>ACTIVE TASKS</span><Zap size={17}/></div><strong>0</strong><small>No tasks running</small></div><div className="stat-card"><div className="stat-top"><span>PROJECTS</span><GitBranch size={17}/></div><strong>—</strong><small>Project indexing not configured</small></div></div>
        <div className="bottom-grid"><div className="panel"><div className="panel-title"><h3>Recent activity</h3><span>EXECUTION FEED</span></div><div className="empty"><Activity size={22}/><b>No activity yet</b><span>Model calls and agent actions will appear here.</span></div></div><div className="panel"><div className="panel-title"><h3>Quick status</h3><span>LOCAL SERVICES</span></div><div className="service-row"><span>Ollama</span><em>{ollamaOnline ? "Connected" : "Disconnected"}</em></div><div className="service-row"><span>RKbot backend</span><em>{backendOnline ? "Connected" : "Starting / offline"}</em></div><div className="service-row"><span>Memory store</span><em>Not configured</em></div></div></div>
        <footer>RKbot <span>·</span> Local-first by design <span>·</span> Early foundation build</footer>
      </section> : <section className="content"><div className="welcome"><div><div className="eyebrow">RKbot WORKSPACE</div><h1>{page}</h1><p>This workspace module is being built. Chat and model discovery are available now.</p></div></div><div className="panel"><h3>{page} is next on the roadmap</h3><p style={{color:"#858c94",fontSize:12}}>The local backend and Ollama integration are connected. Start a conversation or inspect your installed models.</p><button className="primary" onClick={() => setPage(page === "Models" ? "Models" : "Chat")}>Open Chat</button></div></section>}
    </main>
  </div>;
}
