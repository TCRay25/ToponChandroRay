'use client';

import React, { useState, useRef, useEffect } from 'react';
import { FiSend, FiPaperclip, FiMic, FiSquare, FiLoader, FiX } from 'react-icons/fi';
import { chatAPI } from '../utils/api';

export default function ChatComposer({ onSend, disabled = false }) {
  const [text, setText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordStreamRef = useRef(null);

  useEffect(() => {
    if (!isRecording) return;
    const t = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (recordStreamRef.current) {
        recordStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleSubmitText = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled || isUploading) return;
    setErrorMsg('');
    setText('');
    await onSend(trimmed, null);
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploading(true);
    setErrorMsg('');
    try {
      const uploaded = await chatAPI.uploadAttachment(file);
      if (!uploaded.success || !uploaded.data?.url) {
        throw new Error(uploaded.message || 'File upload failed.');
      }
      await onSend(text.trim(), {
        attachmentUrl: uploaded.data.url,
        attachmentType: uploaded.data.attachmentType,
        attachmentName: uploaded.data.attachmentName,
      });
      setText('');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not upload file.');
    } finally {
      setIsUploading(false);
    }
  };

  const startVoiceRecording = async () => {
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const chunks = audioChunksRef.current;
        if (recordStreamRef.current) {
          recordStreamRef.current.getTracks().forEach((t) => t.stop());
          recordStreamRef.current = null;
        }
        if (!chunks.length) return;

        const actualMime = recorder.mimeType || 'audio/webm';
        const ext = actualMime.includes('mp4') ? 'm4a' : 'webm';
        const blob = new Blob(chunks, { type: actualMime });
        const voiceFile = new File([blob], `voice_${Date.now()}.${ext}`, { type: actualMime });

        setIsUploading(true);
        try {
          const uploaded = await chatAPI.uploadAttachment(voiceFile, 'audio');
          if (!uploaded.success || !uploaded.data?.url) {
            throw new Error(uploaded.message || 'Voice upload failed.');
          }
          await onSend('', {
            attachmentUrl: uploaded.data.url,
            attachmentType: 'audio',
            attachmentName: voiceFile.name,
          });
        } catch (err) {
          setErrorMsg(err?.message || 'Voice note failed to send.');
        } finally {
          setIsUploading(false);
        }
      };

      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
    } catch {
      setErrorMsg('Microphone permission denied.');
    }
  };

  const stopAndSendVoice = () => {
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelVoice = () => {
    audioChunksRef.current = [];
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = () => {
        if (recordStreamRef.current) {
          recordStreamRef.current.getTracks().forEach((t) => t.stop());
          recordStreamRef.current = null;
        }
      };
      mediaRecorderRef.current.stop();
    }
  };

  const formatTimer = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="bg-white dark:bg-neutral-950 border-t border-light-border dark:border-neutral-800">
      {errorMsg && (
        <p className="px-4 py-1.5 text-[11px] text-red-400 bg-red-950/30 text-center">
          {errorMsg}
        </p>
      )}

      <form onSubmit={handleSubmitText} className="p-2.5 sm:p-3 flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.zip,.txt"
          onChange={handleFileSelected}
          className="hidden"
        />

        {isRecording ? (
          <>
            <button
              type="button"
              onClick={cancelVoice}
              title="Cancel recording"
              className="p-2.5 rounded-full bg-neutral-100 dark:bg-neutral-900 text-neutral-500 hover:text-red-500 cursor-pointer"
            >
              <FiX />
            </button>
            <div className="flex-1 flex items-center gap-2.5 px-4 py-2 rounded-full bg-red-500/10 text-red-500 text-xs font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
              Recording voice... {formatTimer(recordSeconds)}
            </div>
            <button
              type="button"
              onClick={stopAndSendVoice}
              title="Stop & Send Voice"
              className="p-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <FiSquare className="text-sm" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={disabled || isUploading}
              onClick={() => fileInputRef.current?.click()}
              title="Attach image, video, or file"
              className="p-2.5 rounded-full bg-neutral-100 dark:bg-neutral-900 hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 disabled:opacity-40 cursor-pointer"
            >
              {isUploading ? <FiLoader className="animate-spin" /> : <FiPaperclip />}
            </button>

            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={disabled || isUploading}
              placeholder={isUploading ? 'Uploading media...' : 'Type a message...'}
              className="min-w-0 flex-1 px-4 py-2.5 text-sm rounded-full bg-neutral-100 dark:bg-neutral-900 border border-transparent focus:border-emerald-500 outline-none"
            />

            {text.trim() ? (
              <button
                type="submit"
                disabled={disabled || isUploading}
                className="p-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 transition-colors cursor-pointer"
              >
                <FiSend />
              </button>
            ) : (
              <button
                type="button"
                disabled={disabled || isUploading}
                onClick={startVoiceRecording}
                title="Record Voice Message"
                className="p-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 transition-colors cursor-pointer"
              >
                <FiMic />
              </button>
            )}
          </>
        )}
      </form>
    </div>
  );
}
