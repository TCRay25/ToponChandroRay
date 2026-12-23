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
} from 'react-icons/fi';
import { summaryAPI } from '../../utils/api';

export default function DashboardSummary({ profile }) {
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadSummary = async () => {
      try {
        const res = await summaryAPI.getSummary();
        if (active && res.success && res.data) {
          setSummary((prev) => ({ ...prev, ...res.data }));
        }
      } catch (error) {
        console.error('Failed to fetch admin dashboard summary:', error);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSummary();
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

  return (
    <div className="space-y-6">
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
    </div>
  );
}
