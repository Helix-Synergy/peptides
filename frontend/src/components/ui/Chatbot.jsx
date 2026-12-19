import React, { useState, useRef } from 'react';
const API_URL = process.env.REACT_APP_API_URL || '';
const Chatbot = ({ position = 'right' }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'bot', text: 'Hi! Ask me anything about this website.' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  const isLeft = position === 'left';
  const horizontalClass = isLeft ? 'left-8' : 'right-8';

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    const userMsg = { role: 'user', text: input };
    setMessages((msgs) => [...msgs, userMsg]);
    setInput('');
    setLoading(true);
    try {
      const endpoint = (API_URL ? API_URL.replace(/\/$/, '') : '') + '/api/chatbot';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Chatbot request failed');
      const botText = result.answer || 'Sorry, I could not get an answer.';
      setMessages((msgs) => [...msgs, { role: 'bot', text: botText }]);
    } catch (err) {
      setMessages((msgs) => [...msgs, { role: 'bot', text: err.message || 'Error connecting to the chatbot service.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Button (smaller, left/right based on prop) */}
      <button
        className={`fixed bottom-6 ${horizontalClass} z-50 bg-[#B9935A] hover:bg-[#A98850] text-[#2F2415] rounded-full w-12 h-12 flex items-center justify-center shadow-lg`}
        onClick={() => setOpen((o) => !o)}
        aria-label="Open chatbot"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path d="M8 15h8M9 9h.01M15 9h.01" /></svg>
      </button>

      {/* Chat Window */}
      {open && (
        <div className={`fixed bottom-24 ${horizontalClass} z-50 w-80 max-w-[95vw] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 animate-fade-in-up`}>        
          <div className="bg-[#6B4A2F] text-white px-4 py-3 font-bold">Peptides Chatbot</div>
          <div className="flex-1 flex flex-col gap-2 p-4 overflow-y-auto max-h-96">
            {messages.map((msg, i) => (
              <div key={i} className={`rounded-lg px-3 py-2 text-sm max-w-[90%] ${msg.role === 'user' ? 'bg-[#E6EBF3] self-end text-gray-900' : 'bg-gray-100 self-start text-gray-700'}`}>{msg.text}</div>
            ))}
            {loading && <div className="text-xs text-gray-400">Thinking...</div>}
          </div>
          <form onSubmit={sendMessage} className="flex border-t border-gray-200">
            <input
              ref={inputRef}
              className="flex-1 px-3 py-2 outline-none text-sm"
              type="text"
              placeholder="Type your question..."
              value={input}
              onChange={e => setInput(e.target.value)}
              disabled={loading}
              autoFocus
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#6B4A2F] hover:bg-[#5F432A] text-white font-bold"
              disabled={loading || !input.trim()}
            >
              Send
            </button>
          </form>
        </div>
      )}
    </>
  );
};

export default Chatbot; 