'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { chatAPI } from '../utils/api';
import { FiMessageCircle, FiX, FiSend, FiPhone, FiVideo } from 'react-icons/fi';
import CallModal from './CallModal';

const formatTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const ChatWidget = ({ user }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [activeCall, setActiveCall] = useState(null); // 'audio' | 'video' | null
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const loadChat = useCallback(async () => {
    try {
      const res = await chatAPI.getUserSession();
      if (res.success && Array.isArray(res.data?.messages)) {
        setMessages(res.data.messages);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    if (!user?.isLoggedIn || !user?._id || user?.role === 'admin') return;

    loadChat();
    if (!isOpen) return;

    const timer = setInterval(loadChat, 4000);
    return () => clearInterval(timer);
  }, [user?.isLoggedIn, user?._id, user?.role, isOpen, loadChat]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const message = inputText.trim();
    if (!message) return;

    const optimistic = {
      _id: `local-${Date.now()}`,
      message,
      isOptimistic: true,
      sender: { _id: user._id, name: user.name, avatarUrl: user.avatarUrl, role: user.role },
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInputText('');

    try {
      const res = await chatAPI.sendMessage(message);
      if (res.success && res.data?.session?.messages) {
        setMessages(res.data.session.messages);
      }
    } catch {
      loadChat();
    }
  };

  // Hide floating widget for guests or admin (admin has full-page Chat in Navbar)
  if (!user?.isLoggedIn || user?.role === 'admin') return null;

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50">
      {isOpen && (
        <div className="w-[calc(100vw-2rem)] max-w-sm h-[min(74vh,500px)] bg-white dark:bg-neutral-950 rounded-2xl shadow-2xl flex flex-col border border-light-border dark:border-neutral-800 animate-fadeIn overflow-hidden mb-3">
          {/* WhatsApp / Messenger Header */}
          <div className="px-4 py-3 bg-emerald-600 text-white flex justify-between items-center gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/default-profile.jpg"
                alt="TOPON CHANDRO RAY"
                className="w-8 h-8 rounded-full object-cover border border-white/30"
              />
              <div className="min-w-0">
                <h3 className="font-bold text-xs truncate">TOPON CHANDRO RAY</h3>
                <p className="text-[10px] text-white/80">Live Chat</p>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={() => setActiveCall('audio')}
                title="Audio Call"
                className="p-2 rounded-full hover:bg-white/15 transition-colors cursor-pointer"
              >
                <FiPhone className="text-sm" />
              </button>
              <button
                type="button"
                onClick={() => setActiveCall('video')}
                title="Video Call"
                className="p-2 rounded-full hover:bg-white/15 transition-colors cursor-pointer"
              >
                <FiVideo className="text-sm" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-full hover:bg-white/15 transition-colors cursor-pointer"
              >
                <FiX className="text-base" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 p-4 overflow-y-auto custom-scrollbar space-y-2.5 scroll-smooth bg-neutral-50 dark:bg-neutral-900/50">
            {messages.length === 0 && (
              <p className="text-xs text-center text-neutral-400 pt-10">
                Say hello! You can also start an audio or video call above.
              </p>
            )}
            {messages.map((msg, index) => {
              const isMine = (msg.sender?._id || msg.sender) === user._id;
              return (
                <div
                  key={msg._id || index}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] px-3 py-2 rounded-2xl text-sm break-words whitespace-pre-wrap ${
                      isMine
                        ? 'bg-emerald-600 text-white rounded-br-sm'
                        : 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-bl-sm border border-neutral-200/80 dark:border-neutral-700/60'
                    } ${msg.isOptimistic ? 'opacity-75' : ''}`}
                  >
                    <p>{msg.message}</p>
                    <p
                      className={`text-[10px] mt-0.5 text-right ${
                        isMine ? 'text-white/75' : 'text-neutral-400'
                      }`}
                    >
                      {formatTime(msg.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 bg-white dark:bg-neutral-950 border-t border-light-border dark:border-neutral-800 flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type a message..."
              className="min-w-0 flex-1 px-3.5 py-2 text-sm rounded-full bg-neutral-100 dark:bg-neutral-900 border border-transparent focus:border-emerald-500 outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="p-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <FiSend />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full shadow-lg flex items-center justify-center text-2xl hover:scale-105 transition-transform cursor-pointer"
      >
        {isOpen ? <FiX /> : <FiMessageCircle />}
      </button>

      {activeCall && (
        <CallModal
          mode="outgoing"
          callType={activeCall}
          targetUser={{ name: 'TOPON CHANDRO RAY', avatarUrl: '/default-profile.jpg' }}
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
};

export default ChatWidget;
