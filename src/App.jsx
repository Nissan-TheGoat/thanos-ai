import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import ReactMarkdown from 'react-markdown';
import { auth, googleProvider } from './firebase';

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setReady(true); }), []);

  async function send(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text }]);
    setBusy(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      setMessages((m) => [...m, { role: 'assistant', text: data.answer, images: data.images || [], route: data.route }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: `Error: ${err.message}` }]);
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <p className="center">Loading…</p>;

  if (!user) {
    return (
      <div className="center">
        <h1>THANOS AI</h1>
        <p>One chat. The right AI for every task.</p>
        <button onClick={() => signInWithPopup(auth, googleProvider)}>Sign in with Google</button>
      </div>
    );
  }

  return (
    <div className="app">
      <header>
        <h1>THANOS AI</h1>
        <button className="ghost" onClick={() => signOut(auth)}>Sign out</button>
      </header>
      <main>
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.route && <small className="route">Routed to: {m.route}</small>}
            <ReactMarkdown>{m.text}</ReactMarkdown>
            {m.images?.map((src, j) => <img key={j} src={src} alt="generated" />)}
          </div>
        ))}
        {busy && <p className="thinking">Snapping… 🫰</p>}
      </main>
      <form onSubmit={send}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything…" />
        <button disabled={busy}>Snap</button>
      </form>
    </div>
  );
}
