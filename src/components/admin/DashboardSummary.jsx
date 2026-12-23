'use client';

import React, { useState, useEffect } from 'react';
import {
  FiAward,
  FiArchive,
  FiCheckCircle,
  FiUsers,
  FiMessageSquare,
  FiCreditCard,
  FiFilm,
  FiMessageCircle,
  FiArrowRight,
  FiEdit3,
  FiLayout,
  FiSettings,
  FiActivity,
} from 'react-icons/fi';
import { summaryAPI } from '../../utils/api';

export default function DashboardSummary({ profile, onNavigate }) {
  const [summary, setSummary] = useState({
    projects: 0,
    users: 0,
    messages: 0,
    paymentConfirmations: 0,
    activeChats: 0,
    videos: 0,
    experience: '0 Months',
    deliveryRate: 100,
  });
  const [recentMessages, setRecentMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadOverview = async () => {
      try {
        const token = typeof window !== 'undefined' ? localStorage.getItem('portfolio_token') : null;
        const [summaryRes, messagesRes] = await Promise.all([
          summaryAPI.getSummary(),
          token
            ? fetch('/api/messages', {
                headers: { Authorization: `Bearer ${token}` },
              }).then((r) => r.json()).catch(() => ({ success: false }))
            : Promise.resolve({ success: false }),
        ]);

        if (active && summaryRes.success && summaryRes.data) {
          setSummary((prev) => ({ ...prev, ...summaryRes.data }));
        }
        if (active && messagesRes.success && Array.isArray(messagesRes.data)) {
          setRecentMessages(messagesRes.data.slice(0, 5));
        }
      } catch (error) {
        console.error('Failed to fetch admin dashboard overview:', error);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadOverview();
    return () => {
      active = false;
    };
  }, [profile]);

  const cards = [
    {
      label: 'Published Projects',
      value: summary.projects,
      icon: <FiArchive className="w-5 h-5" />,
      color: 'text-emerald-500 bg-emerald-500/10',
    },
    {
      label: 'Registered Users',
      value: summary.users,
      icon: <FiUsers className="w-5 h-5" />,
      color: 'text-blue-500 bg-blue-500/10',
    },
    {
      label: 'Total Messages',
      value: summary.messages,
      icon: <FiMessageSquare className="w-5 h-5" />,
      color: 'text-amber-500 bg-amber-500/10',
    },
    {
      label: 'Active Live Chats',
      value: summary.activeChats,
      icon: <FiMessageCircle className="w-5 h-5" />,
      color: 'text-cyan-500 bg-cyan-500/10',
    },
    {
      label: 'Payment Confirmations',
      value: summary.paymentConfirmations,
      icon: <FiCreditCard className="w-5 h-5" />,
      color: 'text-purple-500 bg-purple-500/10',
    },
    {
      label: 'Showcase Videos',
      value: summary.videos,
      icon: <FiFilm className="w-5 h-5" />,
      color: 'text-rose-500 bg-rose-500/10',
    },
    {
      label: 'Delivery Rate',
      value: `${summary.deliveryRate}%`,
      icon: <FiCheckCircle className="w-5 h-5" />,
      color: 'text-teal-500 bg-teal-500/10',
    },
    {
      label: 'Experience',
      value: summary.experience,
      icon: <FiAward className="w-5 h-5" />,
      color: 'text-indigo-500 bg-indigo-500/10',
    },
  ];

  const quickActions = [
    { id: 'hero', label: 'Edit Hero & Resume', desc: 'Update headline, bio, portrait, or resume PDF', icon: <FiEdit3 /> },
    { id: 'projects', label: 'Manage Projects', desc: 'Add new portfolio projects or mark delivered', icon: <FiLayout /> },
    { id: 'users', label: 'Manage Users', desc: 'Review registered users and roles', icon: <FiUsers /> },
    { id: 'visibility', label: 'Section Visibility', desc: 'Toggle visible tabs and sections on site', icon: <FiSettings /> },
  ];

  const unreadCount = recentMessages.filter((m) => !m.isRead).length;

  return (
    <div className="space-y-6">
      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((item) => (
          <div
            key={item.label}
            className="p-5 rounded-2xl border border-light-border dark:border-neutral-800 bg-white dark:bg-neutral-900/60 shadow-sm flex items-center gap-4"
          >
            <div className={`p-3 rounded-xl flex-shrink-0 ${item.color}`}>{item.icon}</div>
            <div className="min-w-0">
              <p className="text-2xl font-black tracking-tight tabular-nums text-light-textPrimary dark:text-dark-textPrimary truncate">
                {loading ? '—' : item.value}
              </p>
              <p className="text-xs font-medium text-light-textSecondary dark:text-neutral-400 truncate">
                {item.label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Overview Split: Recent Activity + Quick Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Recent Messages Overview */}
        <div className="xl:col-span-7 p-5 rounded-2xl border border-light-border dark:border-neutral-800 bg-white dark:bg-neutral-900/60 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-2 text-neutral-900 dark:text-white">
              <FiActivity className="text-emerald-500" /> Recent Inquiries &amp; Messages
            </h3>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                {unreadCount} unread
              </span>
            )}
          </div>

          {loading ? (
            <p className="text-xs text-neutral-500 py-6 text-center">Loading overview...</p>
          ) : recentMessages.length === 0 ? (
            <p className="text-xs text-neutral-500 py-8 text-center">
              No messages received yet. Inquiries from the Contact form will appear here.
            </p>
          ) : (
            <div className="divide-y divide-light-border/60 dark:divide-neutral-800">
              {recentMessages.map((msg) => (
                <div key={msg._id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                        {msg.senderName || 'Visitor'}
                      </p>
                      {!msg.isRead && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                      )}
                      {msg.isPaymentConfirmation && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-500/15 text-purple-500">
                          Payment
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-neutral-500 truncate mt-0.5">{msg.message}</p>
                  </div>
                  <span className="text-[10px] text-neutral-400 flex-shrink-0">
                    {msg.createdAt ? new Date(msg.createdAt).toLocaleDateString() : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions & Portfolio Health */}
        <div className="xl:col-span-5 p-5 rounded-2xl border border-light-border dark:border-neutral-800 bg-white dark:bg-neutral-900/60 space-y-4">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Quick Actions</h3>
          <div className="space-y-2.5">
            {quickActions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => onNavigate && onNavigate(action.id)}
                className="w-full p-3 rounded-xl border border-light-border/70 dark:border-neutral-800 hover:border-accent-purple/50 bg-neutral-50/60 dark:bg-neutral-900 hover:bg-neutral-100/80 dark:hover:bg-neutral-800/70 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="p-2 rounded-lg bg-accent-purple/10 text-accent-purple flex-shrink-0">
                    {action.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                      {action.label}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">{action.desc}</p>
                  </div>
                </div>
                <FiArrowRight className="text-neutral-400 flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
