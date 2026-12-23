'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FiPhone, FiPhoneOff, FiMic, FiMicOff, FiVideo, FiVideoOff } from 'react-icons/fi';
import { callAPI } from '../utils/api';

// STUN + Free Public OpenRelay TURN servers so calls work across 4G/WiFi/NAT
const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
  iceCandidatePoolSize: 4,
};

export default function CallModal({
  mode, // 'outgoing' | 'incoming'
  callType = 'audio', // 'audio' | 'video'
  targetUser,
  incomingCall,
  onClose,
}) {
  const [status, setStatus] = useState(mode === 'incoming' ? 'incoming' : 'calling'); // incoming | calling | connecting | connected | ended
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(callType === 'audio');
  const [elapsed, setElapsed] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  const callIdRef = useRef(incomingCall?.id || incomingCall?._id || null);
  const statusRef = useRef(status);
  const endedRef = useRef(false);
  const addedCandidatesCountRef = useRef(0);
  const answerAppliedRef = useRef(false);
  const pendingLocalCandidatesRef = useRef([]);
  const flushTimerRef = useRef(null);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const attachMediaStream = useCallback((el, stream, muted = false) => {
    if (!el || !stream) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = muted;
    if (!muted) el.volume = 1.0;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Mobile autoplay fallback: will play on next user interaction
      });
    }
  }, []);

  const flushLocalCandidates = useCallback(async () => {
    if (!callIdRef.current || pendingLocalCandidatesRef.current.length === 0) return;
    const batch = pendingLocalCandidatesRef.current.splice(0);
    try {
      await callAPI.updateCall({
        callId: callIdRef.current,
        candidates: batch,
      });
    } catch {
      // Put back on failure if call is still active
      if (!endedRef.current) {
        pendingLocalCandidatesRef.current.unshift(...batch);
      }
    }
  }, []);

  const queueLocalCandidate = useCallback(
    (candidateJson) => {
      pendingLocalCandidatesRef.current.push(candidateJson);
      if (flushTimerRef.current) return;
      flushTimerRef.current = setTimeout(() => {
        flushTimerRef.current = null;
        flushLocalCandidates();
      }, 450);
    },
    [flushLocalCandidates]
  );

  const cleanup = useCallback(() => {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    pendingLocalCandidatesRef.current = [];

    if (pcRef.current) {
      try {
        pcRef.current.ontrack = null;
        pcRef.current.onicecandidate = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.oniceconnectionstatechange = null;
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
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((t) => t.stop());
      remoteStreamRef.current = null;
    }
  }, []);

  const endCall = useCallback(
    async (notifyServer = true) => {
      if (endedRef.current) return;
      endedRef.current = true;

      const currentCallId = callIdRef.current;
      const finalStatus = statusRef.current === 'incoming' ? 'rejected' : 'ended';

      cleanup();
      setStatus('ended');

      if (notifyServer && currentCallId) {
        try {
          const token = typeof window !== 'undefined' ? localStorage.getItem('portfolio_token') : null;
          await fetch('/api/call', {
            method: 'PATCH',
            keepalive: true,
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ callId: currentCallId, status: finalStatus }),
          });
        } catch {
          // ignore
        }
      }

      onClose();
    },
    [cleanup, onClose]
  );

  const setupPeerConnection = useCallback(
    async (isVideo) => {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: isVideo ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false,
      });

      localStreamRef.current = stream;
      if (isVideo && localVideoRef.current) {
        attachMediaStream(localVideoRef.current, stream, true);
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;

      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((track) => {
            if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
              remoteStream.addTrack(track);
            }
          });
        } else if (event.track) {
          if (!remoteStream.getTracks().some((t) => t.id === event.track.id)) {
            remoteStream.addTrack(event.track);
          }
        }

        if (remoteVideoRef.current) {
          attachMediaStream(remoteVideoRef.current, remoteStream, false);
        }
        if (remoteAudioRef.current) {
          attachMediaStream(remoteAudioRef.current, remoteStream, false);
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          queueLocalCandidate(event.candidate.toJSON());
        }
      };

      const handleState = () => {
        const state = pc.connectionState || pc.iceConnectionState;
        if (state === 'connected' || pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          setStatus('connected');
          // Ensure audio/video playback is active once connected
          if (remoteAudioRef.current && remoteStreamRef.current) {
            attachMediaStream(remoteAudioRef.current, remoteStreamRef.current, false);
          }
          if (remoteVideoRef.current && remoteStreamRef.current) {
            attachMediaStream(remoteVideoRef.current, remoteStreamRef.current, false);
          }
        } else if (state === 'failed' || state === 'closed') {
          endCall(true);
        }
      };

      pc.onconnectionstatechange = handleState;
      pc.oniceconnectionstatechange = handleState;

      return pc;
    },
    [attachMediaStream, queueLocalCandidate, endCall]
  );

  // Start outgoing call immediately
  useEffect(() => {
    if (mode !== 'outgoing') return;
    let cancelled = false;

    const start = async () => {
      try {
        const pc = await setupPeerConnection(callType === 'video');
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: callType === 'video',
        });
        await pc.setLocalDescription(offer);

        const res = await callAPI.startCall({
          targetUserId: targetUser?._id || targetUser?.id || null,
          callType,
          offer: { type: offer.type, sdp: offer.sdp },
        });

        if (cancelled || endedRef.current) return;
        if (!res.success || !res.data?.id) {
          setErrorMsg(res.message || 'Could not start call.');
          return;
        }
        callIdRef.current = res.data.id;
        // Flush any ICE candidates collected while POST /api/call was in flight
        flushLocalCandidates();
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
  }, [mode, callType, targetUser, setupPeerConnection, flushLocalCandidates, cleanup]);

  // Accept incoming call
  const handleAcceptIncoming = async () => {
    try {
      setStatus('connecting');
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
      flushLocalCandidates();
    } catch (err) {
      setErrorMsg(err?.message || 'Microphone/Camera permission denied.');
    }
  };

  // Poll call state every 1.5s so both sides sync answer, ICE candidates, and hangup
  useEffect(() => {
    const timer = setInterval(async () => {
      if (endedRef.current || !callIdRef.current) return;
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
          setStatus('connecting');
          await pc.setRemoteDescription(new RTCSessionDescription(call.answer));
        }

        if (!pc.remoteDescription) return;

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

  // Call duration timer (starts only when audio/video actually connects)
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
      : targetUser?.name || 'TOPON CHANDRO RAY';
  const peerAvatar =
    mode === 'incoming'
      ? incomingCall?.callerAvatar || '/default-profile.jpg'
      : targetUser?.avatarUrl || '/default-profile.jpg';

  const statusLabel =
    status === 'incoming'
      ? effectiveType === 'video'
        ? 'Incoming video call...'
        : 'Incoming audio call...'
      : status === 'connecting'
        ? 'Connecting audio & video...'
        : status === 'connected'
          ? formatTime(elapsed)
          : 'Calling...';

  return (
    <div className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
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
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-950/75">
                <img
                  src={peerAvatar}
                  alt={peerName}
                  className="w-24 h-24 rounded-full object-cover border-2 border-white/20 mb-4"
                />
                <h3 className="text-xl font-bold">{peerName}</h3>
                <p className="text-sm text-neutral-400 mt-1">{statusLabel}</p>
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
              <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/60 text-xs font-mono">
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
            <p className="text-sm text-neutral-400 mt-1">{statusLabel}</p>
          </div>
        )}

        {errorMsg && (
          <p className="px-6 py-2 text-xs text-center text-red-400 bg-red-950/50">{errorMsg}</p>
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
