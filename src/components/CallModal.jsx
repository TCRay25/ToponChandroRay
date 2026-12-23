'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FiPhone, FiPhoneOff, FiMic, FiMicOff, FiVideo, FiVideoOff } from 'react-icons/fi';
import { callAPI } from '../utils/api';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export default function CallModal({
  mode, // 'outgoing' | 'incoming'
  callType = 'audio', // 'audio' | 'video'
  targetUser, // { _id, name, avatarUrl }
  incomingCall, // existing call record when mode === 'incoming'
  onClose,
}) {
  const [status, setStatus] = useState(mode === 'incoming' ? 'incoming' : 'calling'); // incoming | calling | connected | ended
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(callType === 'audio');
  const [elapsed, setElapsed] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const callIdRef = useRef(incomingCall?.id || incomingCall?._id || null);
  const addedCandidatesCountRef = useRef(0);
  const answerAppliedRef = useRef(false);

  const cleanup = useCallback(() => {
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
  }, []);

  const endCall = useCallback(
    async (notifyServer = true) => {
      if (notifyServer && callIdRef.current) {
        try {
          await callAPI.updateCall({
            callId: callIdRef.current,
            status: status === 'incoming' ? 'rejected' : 'ended',
          });
        } catch {
          // ignore
        }
      }
      cleanup();
      setStatus('ended');
      onClose();
    },
    [cleanup, onClose, status]
  );

  const setupPeerConnection = useCallback(
    async (isVideo) => {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: isVideo,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current && isVideo) {
        localVideoRef.current.srcObject = stream;
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        if (!remoteStream) return;
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
        if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remoteStream;
      };

      pc.onicecandidate = async (event) => {
        if (event.candidate && callIdRef.current) {
          try {
            await callAPI.updateCall({
              callId: callIdRef.current,
              candidate: event.candidate.toJSON(),
            });
          } catch {
            // ignore
          }
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setStatus('connected');
        } else if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
          endCall(false);
        }
      };

      return pc;
    },
    [endCall]
  );

  // Start outgoing call immediately
  useEffect(() => {
    if (mode !== 'outgoing') return;
    let cancelled = false;

    const start = async () => {
      try {
        const pc = await setupPeerConnection(callType === 'video');
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const res = await callAPI.startCall({
          targetUserId: targetUser?._id || targetUser?.id || null,
          callType,
          offer: { type: offer.type, sdp: offer.sdp },
        });

        if (cancelled) return;
        if (!res.success || !res.data?.id) {
          setErrorMsg(res.message || 'Could not start call.');
          return;
        }
        callIdRef.current = res.data.id;
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err?.message || 'Microphone/Camera permission denied.');
        }
      }
    };

    start();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [mode, callType, targetUser, setupPeerConnection, cleanup]);

  // Accept incoming call
  const handleAcceptIncoming = async () => {
    try {
      setStatus('calling');
      const isVideo = (incomingCall?.callType || callType) === 'video';
      const pc = await setupPeerConnection(isVideo);

      if (incomingCall?.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(incomingCall.offer));
      }

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await callAPI.updateCall({
        callId: callIdRef.current,
        status: 'accepted',
        answer: { type: answer.type, sdp: answer.sdp },
      });

      const callerCandidates = Array.isArray(incomingCall?.callerCandidates)
        ? incomingCall.callerCandidates
        : [];
      for (const c of callerCandidates) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(c));
        } catch {
          // ignore
        }
      }
      addedCandidatesCountRef.current = callerCandidates.length;
      setStatus('connected');
    } catch (err) {
      setErrorMsg(err?.message || 'Microphone/Camera permission denied.');
    }
  };

  // Poll signaling state every 1.5s while call is active/ringing
  useEffect(() => {
    const timer = setInterval(async () => {
      if (!callIdRef.current) return;
      try {
        const res = await callAPI.getCall(callIdRef.current);
        const call = res.data;
        if (!call) return;

        if (call.status === 'rejected' || call.status === 'ended') {
          endCall(false);
          return;
        }

        const pc = pcRef.current;
        if (!pc) return;

        if (mode === 'outgoing' && call.answer && !answerAppliedRef.current) {
          answerAppliedRef.current = true;
          await pc.setRemoteDescription(new RTCSessionDescription(call.answer));
          setStatus('connected');
        }

        const remoteCandidates =
          mode === 'outgoing'
            ? Array.isArray(call.calleeCandidates)
              ? call.calleeCandidates
              : []
            : Array.isArray(call.callerCandidates)
              ? call.callerCandidates
              : [];

        if (remoteCandidates.length > addedCandidatesCountRef.current) {
          for (let i = addedCandidatesCountRef.current; i < remoteCandidates.length; i++) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(remoteCandidates[i]));
            } catch {
              // ignore
            }
          }
          addedCandidatesCountRef.current = remoteCandidates.length;
        }
      } catch {
        // ignore transient poll error
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [mode, endCall]);

  // Call duration timer
  useEffect(() => {
    if (status !== 'connected') return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [status]);

  const toggleMute = () => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = isMuted;
    });
    setIsMuted(!isMuted);
  };

  const toggleCamera = () => {
    if (!localStreamRef.current) return;
    localStreamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = isCameraOff;
    });
    setIsCameraOff(!isCameraOff);
  };

  const formatTime = (secs) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const effectiveType = incomingCall?.callType || callType;
  const peerName =
    mode === 'incoming'
      ? incomingCall?.callerName || 'Incoming Call'
      : targetUser?.name || 'Support';
  const peerAvatar =
    mode === 'incoming'
      ? incomingCall?.callerAvatar || '/default-profile.jpg'
      : targetUser?.avatarUrl || '/default-profile.jpg';

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative w-full max-w-lg rounded-3xl overflow-hidden bg-neutral-950 border border-neutral-800 shadow-2xl text-white">
        <audio ref={remoteAudioRef} autoPlay playsInline />

        {effectiveType === 'video' ? (
          <div className="relative h-[440px] sm:h-[500px] bg-neutral-900 flex items-center justify-center">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            {status !== 'connected' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-950/70">
                <img
                  src={peerAvatar}
                  alt={peerName}
                  className="w-24 h-24 rounded-full object-cover border-2 border-white/20 mb-4"
                />
                <h3 className="text-xl font-bold">{peerName}</h3>
                <p className="text-sm text-neutral-400 mt-1">
                  {status === 'incoming' ? 'Incoming video call...' : 'Calling...'}
                </p>
              </div>
            )}
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="absolute top-4 right-4 w-28 h-36 rounded-2xl object-cover border border-white/20 bg-black shadow-lg"
            />
            {status === 'connected' && (
              <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/50 text-xs font-mono">
                {formatTime(elapsed)}
              </div>
            )}
          </div>
        ) : (
          <div className="py-14 px-6 flex flex-col items-center text-center bg-gradient-to-b from-neutral-900 to-neutral-950">
            <div className="relative mb-5">
              {status !== 'connected' && (
                <span className="absolute -inset-3 rounded-full bg-emerald-500/20 animate-ping" />
              )}
              <img
                src={peerAvatar}
                alt={peerName}
                className="relative w-24 h-24 rounded-full object-cover border-2 border-emerald-500/50"
              />
            </div>
            <h3 className="text-xl font-bold">{peerName}</h3>
            <p className="text-sm text-neutral-400 mt-1">
              {status === 'incoming'
                ? 'Incoming audio call...'
                : status === 'connected'
                  ? formatTime(elapsed)
                  : 'Calling...'}
            </p>
          </div>
        )}

        {errorMsg && (
          <p className="px-6 py-2 text-xs text-center text-red-400 bg-red-950/40">{errorMsg}</p>
        )}

        {/* Controls Bar */}
        <div className="p-5 flex items-center justify-center gap-4 bg-neutral-950 border-t border-neutral-800/80">
          {status === 'incoming' ? (
            <>
              <button
                onClick={() => endCall(true)}
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center text-xl transition-transform hover:scale-105 cursor-pointer"
                aria-label="Decline call"
              >
                <FiPhoneOff />
              </button>
              <button
                onClick={handleAcceptIncoming}
                className="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center text-xl transition-transform hover:scale-105 cursor-pointer"
                aria-label="Accept call"
              >
                {effectiveType === 'video' ? <FiVideo /> : <FiPhone />}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={toggleMute}
                className={`w-12 h-12 rounded-full flex items-center justify-center text-lg transition-colors cursor-pointer ${
                  isMuted ? 'bg-red-500/20 text-red-400' : 'bg-neutral-800 hover:bg-neutral-700'
                }`}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <FiMicOff /> : <FiMic />}
              </button>

              {effectiveType === 'video' && (
                <button
                  onClick={toggleCamera}
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-lg transition-colors cursor-pointer ${
                    isCameraOff ? 'bg-red-500/20 text-red-400' : 'bg-neutral-800 hover:bg-neutral-700'
                  }`}
                  aria-label={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
                >
                  {isCameraOff ? <FiVideoOff /> : <FiVideo />}
                </button>
              )}

              <button
                onClick={() => endCall(true)}
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center text-xl transition-transform hover:scale-105 cursor-pointer"
                aria-label="End call"
              >
                <FiPhoneOff />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
