'use client';

import React from 'react';
import { FiFileText, FiDownload } from 'react-icons/fi';

const formatMsgTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

export default function ChatMessageBubble({ msg, isMine }) {
  const { message, attachmentUrl, attachmentType, attachmentName, createdAt, isOptimistic } = msg;

  return (
    <div
      className={`max-w-[80%] sm:max-w-[70%] px-3 py-2.5 rounded-2xl text-sm break-words whitespace-pre-wrap shadow-xs space-y-2 ${
        isMine
          ? 'bg-emerald-600 text-white rounded-br-sm'
          : 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-bl-sm border border-neutral-200/80 dark:border-neutral-700/60'
      } ${isOptimistic ? 'opacity-75' : ''}`}
    >
      {attachmentUrl && attachmentType === 'image' && (
        <a href={attachmentUrl} target="_blank" rel="noopener noreferrer" className="block">
          <img
            src={attachmentUrl}
            alt={attachmentName || 'Image'}
            className="max-h-64 w-auto rounded-xl object-cover border border-black/10"
          />
        </a>
      )}

      {attachmentUrl && attachmentType === 'video' && (
        <video
          src={attachmentUrl}
          controls
          playsInline
          className="max-h-64 w-full rounded-xl bg-black"
        />
      )}

      {attachmentUrl && attachmentType === 'audio' && (
        <div className="min-w-[210px] sm:min-w-[250px]">
          <audio src={attachmentUrl} controls className="w-full h-9" />
        </div>
      )}

      {attachmentUrl && attachmentType === 'file' && (
        <a
          href={attachmentUrl}
          target="_blank"
          rel="noopener noreferrer"
          download
          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
            isMine
              ? 'bg-white/15 hover:bg-white/25 text-white'
              : 'bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200'
          }`}
        >
          <FiFileText className="text-base flex-shrink-0" />
          <span className="truncate flex-1">{attachmentName || 'Download file'}</span>
          <FiDownload className="flex-shrink-0" />
        </a>
      )}

      {message && <p>{message}</p>}

      <p className={`text-[10px] text-right ${isMine ? 'text-white/75' : 'text-neutral-400'}`}>
        {formatMsgTime(createdAt)}
      </p>
    </div>
  );
}
