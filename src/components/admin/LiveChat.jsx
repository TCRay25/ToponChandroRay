'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { chatAPI } from '../../utils/api';
import {
  FiSend,
  FiMessageCircle,
  FiUser,
  FiArrowLeft,
  FiPhone,
  FiVideo,
  FiSearch,
} from 'react-icons/fi';
import Spinner from '../ui/Spinner';
import CallModal from '../CallModal';

const formatMsgTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const LiveChat = ({ adminUser }) => {
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [activeCall, setActiveCall] = useState(null); // { callType: 'audio' | 'video', targetUser }
  const messagesEndRef = useRef(null);
  const selectedSessionRef = useRef(null);

  useEffect(() => {
    selectedSessionRef.current = selectedSession;
  }, [selectedSession]);

  const loadSessions = useCallback(async () => {
    try {
      const res = await chatAPI.getAdminSessions();
      if (res.success && Array.isArray(res.data)) {
        setSessions(res.data);
        if (selectedSessionRef.current) {
          const updated = res.data.find((s) => s._id === selectedSessionRef.current._id);
          if (updated) setSelectedSession(updated);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!adminUser?._id) return;
    loadSessions();
    const timer = setInterval(loadSessions, 4000);
    return () => clearInterval(timer);
  }, [adminUser?._id, loadSessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedSession?.messages?.length]);

  const handleSelectSession = async (session) => {
    setSelectedSession(session);
    if (session.adminHasUnread) {
      setSessions((prev) =>
        prev.map((s) => (s._id === session._id ? { ...s, adminHasUnread: false } : s))
      );
      try {
        await chatAPI.markRead(session._id);
      } catch {
        // ignore
      }
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const message = inputText.trim();
    if (!message || !selectedSession) return;

    const optimisticSession = {
      ...selectedSession,
      lastMessageAt: new Date().toISOString(),
      messages: [
        ...(selectedSession.messages || []),
        {
          _id: `local-${Date.now()}`,
          message,
          isOptimistic: true,
          sender: {
            _id: adminUser._id,
            name: adminUser.name,
            avatarUrl: adminUser.avatarUrl,
            role: 'admin',
          },
          createdAt: new Date().toISOString(),
        },
      ],
    };

    setSelectedSession(optimisticSession);
    setSessions((prev) =>
      prev.map((s) => (s._id === optimisticSession._id ? optimisticSession : s))
    );
    setInputText('');

    try {
      const res = await chatAPI.sendMessage(message, selectedSession.user?._id);
      if (res.success && res.data?.session) {
        setSelectedSession(res.data.session);
        setSessions((prev) =>
          prev.map((s) => (s._id === res.data.session._id ? res.data.session : s))
        );
      }
    } catch {
      loadSessions();
    }
  };

  const filteredSessions = sessions.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (s.user?.name || '').toLowerCase().includes(q) ||
      (s.user?.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <section className="w-full max-w-6xl mx-auto">
      <div className="bg-white dark:bg-neutral-950 rounded-2xl border border-light-border dark:border-neutral-800 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-8.5rem)] min-h-[540px]">
        {/* Left Sidebar — Messenger / WhatsApp Conversation List */}
        <div
          className={`md:col-span-4 border-r border-light-border dark:border-neutral-800 flex flex-col min-h-0 ${
            selectedSession ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-light-border dark:border-neutral-800 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold flex items-center gap-2 text-neutral-900 dark:text-white">
                <FiMessageCircle className="text-emerald-500" /> Chats
              </h2>
              <span className="text-xs font-semibold text-neutral-500">
                {sessions.length} active
              </span>
            </div>
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-sm" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search conversations..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-transparent focus:border-neutral-300 dark:focus:border-neutral-700 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
            {isLoading ? (
              <div className="flex justify-center items-center h-full">
                <Spinner />
              </div>
            ) : filteredSessions.length === 0 ? (
              <p className="text-xs text-neutral-500 text-center pt-12">
                No conversations yet.
              </p>
            ) : (
              filteredSessions.map((session) => {
                const lastMsg = session.messages?.[session.messages.length - 1];
                const isSelected = selectedSession?._id === session._id;
                return (
                  <button
                    key={session._id}
                    type="button"
                    onClick={() => handleSelectSession(session)}
                    className={`w-full text-left p-3 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/10 dark:bg-emerald-500/15'
                        : 'hover:bg-neutral-100 dark:hover:bg-neutral-900'
                    }`}
                  >
                    <div className="relative flex-shrink-0">
                      <img
                        src={session.user?.avatarUrl || '/default-profile.jpg'}
                        alt={session.user?.name || 'User'}
                        className="w-11 h-11 rounded-full object-cover border border-neutral-200 dark:border-neutral-800"
                      />
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-neutral-950" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-sm truncate text-neutral-900 dark:text-white">
                          {session.user?.name || 'User'}
                        </p>
                        <span className="text-[10px] text-neutral-400 flex-shrink-0">
                          {formatMsgTime(lastMsg?.createdAt || session.lastMessageAt)}
                        </span>
                      </div>
                      <p
                        className={`text-xs truncate mt-0.5 ${
                          session.adminHasUnread
                            ? 'font-semibold text-neutral-900 dark:text-white'
                            : 'text-neutral-500'
                        }`}
                      >
                        {lastMsg?.message || 'No messages yet'}
                      </p>
                    </div>
                    {session.adminHasUnread && (
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Chat Area — WhatsApp / Messenger Thread + Audio/Video Call */}
        <div
          className={`md:col-span-8 flex flex-col min-h-0 bg-neutral-50/70 dark:bg-neutral-900/40 ${
            !selectedSession ? 'hidden md:flex' : 'flex'
          }`}
        >
          {selectedSession ? (
            <>
              {/* Header with Audio & Video Call Buttons */}
              <div className="px-4 py-3 bg-white dark:bg-neutral-950 border-b border-light-border dark:border-neutral-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedSession(null)}
                    className="md:hidden p-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-900 text-neutral-500"
                  >
                    <FiArrowLeft />
                  </button>
                  <img
                    src={selectedSession.user?.avatarUrl || '/default-profile.jpg'}
                    alt={selectedSession.user?.name || 'User'}
                    className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate text-neutral-900 dark:text-white">
                      {selectedSession.user?.name || 'User'}
                    </p>
                    <p className="text-[11px] text-emerald-500 truncate">
                      {selectedSession.user?.email || 'Active now'}
                    </p>
                  </div>
                </div>

                {/* Audio & Video Call Controls */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCall({ callType: 'audio', targetUser: selectedSession.user })
                    }
                    title="Audio Call"
                    className="p-2.5 rounded-full bg-neutral-100 dark:bg-neutral-900 hover:bg-emerald-500 hover:text-white text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                  >
                    <FiPhone className="text-base" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCall({ callType: 'video', targetUser: selectedSession.user })
                    }
                    title="Video Call"
                    className="p-2.5 rounded-full bg-neutral-100 dark:bg-neutral-900 hover:bg-emerald-500 hover:text-white text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                  >
                    <FiVideo className="text-base" />
                  </button>
                </div>
              </div>

              {/* Messages List */}
              <div className="flex-1 min-h-0 p-4 overflow-y-auto custom-scrollbar space-y-3">
                {(selectedSession.messages || []).map((msg, index) => {
                  const isAdmin =
                    msg.sender?.role === 'admin' || msg.sender?._id === adminUser._id;
                  return (
                    <div
                      key={msg._id || index}
                      className={`flex items-end gap-2 ${
                        isAdmin ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isAdmin && (
                        <img
                          src={
                            msg.sender?.avatarUrl ||
                            selectedSession.user?.avatarUrl ||
                            '/default-profile.jpg'
                          }
                          alt={msg.sender?.name || 'User'}
                          className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                        />
                      )}
                      <div
                        className={`max-w-[78%] sm:max-w-[70%] px-3.5 py-2.5 rounded-2xl text-sm break-words whitespace-pre-wrap shadow-xs ${
                          isAdmin
                            ? 'bg-emerald-600 text-white rounded-br-sm'
                            : 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-bl-sm border border-neutral-200/80 dark:border-neutral-700/60'
                        } ${msg.isOptimistic ? 'opacity-75' : ''}`}
                      >
                        <p>{msg.message}</p>
                        <p
                          className={`text-[10px] mt-1 text-right ${
                            isAdmin ? 'text-white/75' : 'text-neutral-400'
                          }`}
                        >
                          {formatMsgTime(msg.createdAt)}
                        </p>
                      </div>
                      {isAdmin &&
                        (adminUser.avatarUrl ? (
                          <img
                            src={adminUser.avatarUrl}
                            alt={adminUser.name}
                            className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center flex-shrink-0">
                            <FiUser />
                          </div>
                        ))}
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input Bar */}
              <form
                onSubmit={handleSendMessage}
                className="p-3 bg-white dark:bg-neutral-950 border-t border-light-border dark:border-neutral-800 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type a message..."
                  className="min-w-0 flex-1 px-4 py-2.5 text-sm rounded-full bg-neutral-100 dark:bg-neutral-900 border border-transparent focus:border-emerald-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="p-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <FiSend />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-neutral-500">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-2xl mb-3">
                <FiMessageCircle />
              </div>
              <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                Select a conversation
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                Chat in real time or start an audio / video call.
              </p>
            </div>
          )}
        </div>
      </div>

      {activeCall && (
        <CallModal
          mode="outgoing"
          callType={activeCall.callType}
          targetUser={activeCall.targetUser}
          onClose={() => setActiveCall(null)}
        />
      )}
    </section>
  );
};

export default LiveChat;
