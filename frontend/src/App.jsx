import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Settings, Terminal, Globe, Folder, Box } from 'lucide-react';
import './index.css';

function App() {
  const [messages, setMessages] = useState([
    { role: 'ai', content: 'Hello! I am your AI Agent console. How can I help you today?' }
  ]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState('gpt-4-turbo');
  const [showSettings, setShowSettings] = useState(false);
  const [keys, setKeys] = useState({ openai: '', anthropic: '' });
  const [logs, setLogs] = useState([
    { type: 'info', text: 'System initialized.' },
    { type: 'info', text: 'Backend connected at http://localhost:5006' }
  ]);
  const chatRef = useRef(null);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');

    try {
      setLogs(prev => [...prev, { type: 'exe', text: `Querying ${model}...` }]);
      const response = await fetch('http://localhost:5006/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input, model, history: messages })
      });
      const data = await response.json();
      
      if (data.error) throw new Error(data.error);

      setMessages(prev => [...prev, { role: 'ai', content: data.message }]);
      setLogs(prev => [...prev, { type: 'success', text: 'Response received.' }]);
    } catch (err) {
      setLogs(prev => [...prev, { type: 'error', text: `Error: ${err.message}` }]);
    }
  };

  const handleSaveKeys = async () => {
    try {
      const response = await fetch('http://localhost:5006/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ openaiKey: keys.openai, anthropicKey: keys.anthropic })
      });
      if (response.ok) {
        setLogs(prev => [...prev, { type: 'success', text: 'API Keys updated.' }]);
        setShowSettings(false);
      }
    } catch (err) {
      setLogs(prev => [...prev, { type: 'error', text: `Failed to save keys: ${err.message}` }]);
    }
  };

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%' }}>
      {/* Sidebar */}
      <div className="sidebar">
        <div style={{ marginBottom: '40px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Box size={32} color="var(--primary)" fill="rgba(0, 242, 255, 0.2)" />
          <h2 style={{ fontSize: '1.2rem', fontWeight: 'bold', letterSpacing: '1px' }}>AJ-Minibot</h2>
        </div>

        <div className="model-selector">
          <button 
            className={`model-btn ${model.startsWith('gpt') ? 'active' : ''}`}
            onClick={() => setModel('gpt-4-turbo')}
          >
            ChatGPT
          </button>
          <button 
            className={`model-btn ${model.includes('claude') ? 'active' : ''}`}
            onClick={() => setModel('claude-3-opus-20240229')}
          >
            Claude
          </button>
        </div>

        <button 
          onClick={() => setShowSettings(true)}
          style={{ 
            display: 'flex', alignItems: 'center', gap: '8px', 
            padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.05)',
            color: 'var(--text)', width: '100%', marginBottom: '20px', cursor: 'pointer'
          }}
        >
          <Settings size={16} /> API Settings
        </button>

        <div style={{ marginTop: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-dim)', marginBottom: '15px' }}>
            <Settings size={16} />
            <span style={{ fontSize: '14px' }}>Capabilities</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <button 
              className="model-btn" 
              onClick={() => setInput("Build a web application that...")}
              style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px' }}
            >
              <Box size={14} /> App Development
            </button>
            <button 
              className="model-btn"
              onClick={() => setInput("Write a python script to...")}
              style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px' }}
            >
              <Terminal size={14} /> Python Lab
            </button>
            <button 
              className="model-btn"
              onClick={() => handleSend("Open VS Code")}
              style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px' }}
            >
              <Globe size={14} /> VS Code Mode
            </button>
          </div>
        </div>

        <div className="execution-log">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: 'var(--text-dim)' }}>
            <Terminal size={12} /> <span>Live Log</span>
          </div>
          {logs.map((log, i) => (
            <div key={i} className="log-entry" style={{ color: log.type === 'error' ? '#ff4444' : log.type === 'success' ? '#00ff00' : '#00f2ff' }}>
              &gt; {log.text}
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="main-content">
        <div className="chat-window" ref={chatRef}>
          {messages.map((msg, i) => (
            <div key={i} className={`message ${msg.role === 'user' ? 'user' : 'ai'}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', opacity: 0.6, fontSize: '12px' }}>
                {msg.role === 'user' ? <User size={12} /> : <Bot size={12} />}
                {msg.role === 'user' ? 'User' : 'Assistant'}
              </div>
              {msg.content}
            </div>
          ))}
        </div>

        <div className="input-area">
          <div className="input-container">
            <input 
              type="text" 
              placeholder={`Message ${model.includes('claude') ? 'Claude' : 'ChatGPT'}...`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            />
            <button onClick={handleSend}>
              <Send size={20} />
            </button>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(10px)', zIndex: 1000
        }}>
          <div className="message ai" style={{ width: '400px', padding: '30px' }}>
            <h3 style={{ marginBottom: '20px' }}>API Configuration</h3>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-dim)', marginBottom: '5px' }}>OpenAI API Key</label>
              <input 
                type="password" 
                style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', padding: '10px', borderRadius: '8px' }}
                value={keys.openai}
                onChange={(e) => setKeys({...keys, openai: e.target.value})}
              />
            </div>
            <div style={{ marginBottom: '25px' }}>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-dim)', marginBottom: '5px' }}>Anthropic API Key</label>
              <input 
                type="password" 
                style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', padding: '10px', borderRadius: '8px' }}
                value={keys.anthropic}
                onChange={(e) => setKeys({...keys, anthropic: e.target.value})}
              />
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button 
                onClick={handleSaveKeys}
                style={{ flex: 1, background: 'var(--primary)', color: 'black', padding: '12px', borderRadius: '8px', fontWeight: 'bold' }}
              >
                Save Keys
              </button>
              <button 
                onClick={() => setShowSettings(false)}
                style={{ flex: 1, background: 'transparent', border: '1px solid var(--glass-border)', color: 'white', padding: '12px', borderRadius: '8px' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
