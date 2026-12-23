'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { chatAPI } from '../utils/api';
import { FiPhone, FiVideo, FiMessageCircle } from 'react-icons/fi';
import Spinner from './ui/Spinner';
import CallModal from './CallModal';
import ChatMessageBubble from './ChatMessageBubble';
import ChatComposer from './ChatComposer';

const SUPPORT_TARGET = { name: 'TOPON CHANDRO RAY', avatarUrl: '/default-profile.jpg' };

export default function UserChat({ user }) {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCall, setActiveCall] = useState(null); // 'audio' | 'video' | null
  const messagesEndRef = useRef(null);

  const loadChat = useCallback(async () => {
    try {
      const res = await chatAPI.getUserSession();
      if (res.success && Array.isArray(res.data?.messages)) {
        setMessages(res.data.messages);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user?.isLoggedIn || !user?._id) return;
    loadChat();
    const timer = setInterval(loadChat, 4000);
    return () => clearInterval(timer);
  }, [user?.isLoggedIn, user?._id, loadChat]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (message, attachment) => {
    const optimistic = {
      _id: `local-${Date.now()}`,
      message,
      ...(attachment || {}),
      isOptimistic: true,
      sender: { _id: user._id, name: user.name, avatarUrl: user.avatarUrl, role: user.role },
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const res = await chatAPI.sendMessage(message, null, attachment);
      if (res.success && res.data?.session?.messages) {
        setMessages(res.data.session.messages);
      }
    } catch {
      loadChat();
    }
  };

  const handleCloseCall = useCallback(() => {
    setActiveCall(null);
    setTimeout(loadChat, 600);
  }, [loadChat]);

  return (
    <section className="w-full max-w-4xl mx-auto">
      <div className="bg-white dark:bg-neutral-950 rounded-2xl border border-light-border dark:border-neutral-800 shadow-sm overflow-hidden flex flex-col h-[calc(100vh-8.5rem)] min-h-[520px]">
        {/* Header — WhatsApp / Messenger Style */}
        <div className="px-4 sm:px-5 py-3.5 bg-white dark:bg-neutral-950 border-b border-light-border dark:border-neutral-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex-shrink-0">
              <img
                src="/default-profile.jpg"
                alt="TOPON CHANDRO RAY"
                className="w-10 h-10 rounded-full object-cover border border-neutral-200 dark:border-neutral-800"
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-neutral-950" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-sm truncate text-neutral-900 dark:text-white">
                TOPON CHANDRO RAY
              </h2>
              <p className="text-[11px] text-emerald-500">Online · Direct Chat</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setActiveCall('audio')}
              title="Audio Call"
              className="p-2.5 rounded-full bg-neutral-100 dark:bg-neutral-900 hover:bg-emerald-500 hover:text-white text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
            >
              <FiPhone className="text-base" />
            </button>
            <button
              type="button"
              onClick={() => setActiveCall('video')}
              title="Video Call"
              className="p-2.5 rounded-full bg-neutral-100 dark:bg-neutral-900 hover:bg-emerald-500 hover:text-white text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
            >
              <FiVideo className="text-base" />
            </button>
          </div>
        </div>

        {/* Messages Thread */}
        <div className="flex-1 min-h-0 p-4 overflow-y-auto custom-scrollbar space-y-3 bg-neutral-50/70 dark:bg-neutral-900/40">
          {isLoading ? (
            <div className="flex justify-center items-center h-full">
              <Spinner />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center text-neutral-500 px-4">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-2xl mb-3">
                <FiMessageCircle />
              </div>
              <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                Start a conversation
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                Send text, voice notes, photos, videos, files, or start an audio / video call.
              </p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const isMine = (msg.sender?._id || msg.sender) === user._id;
              return (
                <div
                  key={msg._id || index}
                  className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  {!isMine && (
                    <img
                      src={msg.sender?.avatarUrl || '/default-profile.jpg'}
                      alt="TOPON CHANDRO RAY"
                      className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                    />
                  )}
                  <ChatMessageBubble msg={msg} isMine={isMine} />
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Composer (Text + Voice + Image/Video/File) */}
        <ChatComposer onSend={handleSend} />
      </div>

      {activeCall && (
        <CallModal
          mode="outgoing"
          callType={activeCall}
          targetUser={SUPPORT_TARGET}
          onClose={handleCloseCall}
        />
      )}
    </section>
  );
}
