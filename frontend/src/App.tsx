import { useEffect, useState } from "react";
import { Activity, Bot, BrainCircuit, Code2, Cpu, FolderOpen, GitBranch, LayoutDashboard, Network, Plus, Settings2, Workflow, Zap } from "lucide-react";

type Model = { name: string; size?: number; details?: { parameter_size?: string; family?: string } };
type ModelResponse = { connected: boolean; models: Model[]; message?: string };

const nav = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Chat", icon: Bot }, { label: "Developer", icon: Code2 },
  { label: "Projects", icon: FolderOpen }, { label: "Automations", icon: Workflow },
  { label: "Models", icon: BrainCircuit }, { label: "Connections", icon: Network },
  { label: "Monitoring", icon: Activity }
];

export default function App() {
  const [backendOnline, setBackendOnline] = useState(false);
  const [ollamaOnline, setOllamaOnline] = useState(false);
  const [models, setModels] = useState<Model[]>([]);

  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      try {
        const response = await fetch("http://127.0.0.1:8765/api/models", { cache: "no-store" });
        if (!response.ok) throw new Error("Backend unavailable");
        const data = await response.json() as ModelResponse;
        if (!alive) return;
        setBackendOnline(true);
        setOllamaOnline(data.connected);
        setModels(data.models ?? []);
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

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">RK</div><div><b>RKbot</b><small>PERSONAL AI WORKSTATION</small></div></div>
      <button className="new-chat"><Plus size={16}/> New conversation</button>
      <div className="nav-label">WORKSPACE</div>
      {nav.map(({label,icon:Icon,active}) => <button key={label} className={active ? "nav-item active" : "nav-item"}><Icon size={17}/>{label}</button>)}
      <div className="sidebar-bottom"><button className="nav-item"><Settings2 size={17}/> Settings</button><div className="local-status"><span/> Local workspace</div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span className="muted">WORKSPACE</span><span className="slash">/</span> Overview</div><div className="top-actions"><span className="status"><i/> {ollamaOnline ? "Ollama connected" : "Ollama disconnected"}</span><div className="avatar">RK</div></div></header>
      <section className="content">
        <div className="welcome"><div><div className="eyebrow">YOUR LOCAL AI WORKSPACE</div><h1>Welcome to RKbot.</h1><p>Your models, agents and automations — in one place.</p></div><button className="primary"><Plus size={16}/> New task</button></div>
        <div className="quick-grid">
          <button className="quick-card"><div className="quick-icon"><Bot/></div><b>Start a conversation</b><span>Ask your local AI assistant anything.</span></button>
          <button className="quick-card"><div className="quick-icon"><Code2/></div><b>Open developer mode</b><span>Work on a project with your coding agent.</span></button>
          <button className="quick-card"><div className="quick-icon"><Workflow/></div><b>Manage automations</b><span>Build and supervise workflows.</span></button>
        </div>
        <div className="section-heading"><div><h2>System overview</h2><p>Live status from your local services.</p></div><span className="live-tag"><i/> {backendOnline ? "BACKEND ONLINE" : "WAITING FOR BACKEND"}</span></div>
        <div className="stats-grid">
          <div className="stat-card"><div className="stat-top"><span>MODEL RUNTIME</span><Cpu size={17}/></div><strong>Ollama</strong><small>{ollamaOnline ? "Connected on this device" : backendOnline ? "Ollama is not reachable" : "Waiting for backend"}</small></div>
          <div className="stat-card"><div className="stat-top"><span>LOCAL MODELS</span><BrainCircuit size={17}/></div><strong>{ollamaOnline ? models.length : "—"}</strong><small>{ollamaOnline ? "Installed models discovered" : "Waiting for model discovery"}</small></div>
          <div className="stat-card"><div className="stat-top"><span>ACTIVE TASKS</span><Zap size={17}/></div><strong>0</strong><small>No tasks running</small></div>
          <div className="stat-card"><div className="stat-top"><span>PROJECTS</span><GitBranch size={17}/></div><strong>—</strong><small>Project indexing not configured</small></div>
        </div>
        <div className="bottom-grid">
          <div className="panel"><div className="panel-title"><h3>Recent activity</h3><span>EXECUTION FEED</span></div><div className="empty"><Activity size={22}/><b>No activity yet</b><span>Model calls and agent actions will appear here.</span></div></div>
          <div className="panel"><div className="panel-title"><h3>Quick status</h3><span>LOCAL SERVICES</span></div><div className="service-row"><span>Ollama</span><em>{ollamaOnline ? "Connected" : "Disconnected"}</em></div><div className="service-row"><span>RKbot backend</span><em>{backendOnline ? "Connected" : "Starting / offline"}</em></div><div className="service-row"><span>Memory store</span><em>Not configured</em></div></div>
        </div>
        <footer>RKbot <span>·</span> Local-first by design <span>·</span> Early foundation build</footer>
      </section>
    </main>
  </div>;
}
