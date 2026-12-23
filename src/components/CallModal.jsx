'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  FiPhone,
  FiPhoneOff,
  FiMic,
  FiMicOff,
  FiVideo,
  FiVideoOff,
  FiVolume2,
  FiRefreshCw,
} from 'react-icons/fi';
import { callAPI } from '../utils/api';

function buildIceServers() {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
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
      urls: 'turns:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ];

  if (
    process.env.NEXT_PUBLIC_TURN_URL &&
    process.env.NEXT_PUBLIC_TURN_USERNAME &&
    process.env.NEXT_PUBLIC_TURN_CREDENTIAL
  ) {
    servers.unshift({
      urls: process.env.NEXT_PUBLIC_TURN_URL,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    });
  }

  return { iceServers: servers, iceCandidatePoolSize: 4 };
}

function createSilentCanvasVideoTrack() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 2, 2);
    }
    const stream = canvas.captureStream(1);
    return stream.getVideoTracks()[0] || null;
  } catch {
    return null;
  }
}

export default function CallModal({
  mode, // 'outgoing' | 'incoming'
  callType = 'audio', // 'audio' | 'video'
  targetUser,
  incomingCall,
  onClose,
}) {
  const initialType = incomingCall?.callType || callType;
  const [activeCallType, setActiveCallType] = useState(initialType); // can upgrade 'audio' -> 'video' live!
  const [status, setStatus] = useState(mode === 'incoming' ? 'incoming' : 'calling');
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(initialType === 'audio');
  const [facingMode, setFacingMode] = useState('user');
  const [isFlipping, setIsFlipping] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsAudioTap, setNeedsAudioTap] = useState(false);

  const onCloseRef = useRef(onClose);
  const targetUserRef = useRef(targetUser);
  const incomingCallRef = useRef(incomingCall);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    targetUserRef.current = targetUser;
  }, [targetUser]);
  useEffect(() => {
    incomingCallRef.current = incomingCall;
  }, [incomingCall]);

  const pcRef = useRef(null);
  const videoSenderRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  const callIdRef = useRef(incomingCall?.id || incomingCall?._id || null);
  const statusRef = useRef(status);
  const elapsedRef = useRef(0);
  const endedRef = useRef(false);
  const startedRef = useRef(false);
  const addedCandidatesCountRef = useRef(0);
  const answerAppliedRef = useRef(false);
  const pendingLocalCandidatesRef = useRef([]);
  const flushTimerRef = useRef(null);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  // Synthesized ringtone while ringing
  useEffect(() => {
    if (status !== 'incoming' && status !== 'calling') return;
    if (typeof window === 'undefined') return;

    let ctx = null;
    let ringInterval = null;

    const playTone = () => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!ctx) ctx = new AudioCtx();
        if (ctx.state === 'suspended') return;

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(status === 'incoming' ? 520 : 440, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.55);
      } catch {
        // ignore
      }
    };

    playTone();
    ringInterval = setInterval(playTone, 2000);

    return () => {
      if (ringInterval) clearInterval(ringInterval);
      if (ctx) ctx.close().catch(() => {});
    };
  }, [status]);

  const playRemoteMedia = useCallback(() => {
    const stream = remoteStreamRef.current;
    if (!stream) return;

    // Create a fresh MediaStream wrapper so mobile browsers repaint newly unmuted video tracks
    const freshStream = new MediaStream(stream.getTracks());

    const tryPlay = (el) => {
      if (!el) return;
      el.srcObject = freshStream;
      el.muted = false;
      el.volume = 1.0;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => setNeedsAudioTap(false)).catch(() => setNeedsAudioTap(true));
      }
    };

    tryPlay(remoteAudioRef.current);
    tryPlay(remoteVideoRef.current);
  }, []);

  // Re-attach local & remote video streams whenever UI switches from audio -> video
  useEffect(() => {
    if (activeCallType !== 'video') return;
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
      localVideoRef.current.muted = true;
      localVideoRef.current.play().catch(() => {});
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      playRemoteMedia();
    }
  }, [activeCallType, playRemoteMedia]);

  const flushLocalCandidates = useCallback(async () => {
    if (endedRef.current || !callIdRef.current || pendingLocalCandidatesRef.current.length === 0) {
      return;
    }
    const batch = pendingLocalCandidatesRef.current.splice(0);
    try {
      await callAPI.updateCall({
        callId: callIdRef.current,
        candidates: batch,
      });
    } catch {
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
    videoSenderRef.current = null;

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
          const token =
            typeof window !== 'undefined' ? localStorage.getItem('portfolio_token') : null;
          await fetch('/api/call', {
            method: 'PATCH',
            keepalive: true,
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              callId: currentCallId,
              status: finalStatus,
              durationSeconds: elapsedRef.current,
            }),
          });
        } catch {
          // ignore
        }
      }

      if (onCloseRef.current) onCloseRef.current();
    },
    [cleanup]
  );

  useEffect(() => {
    const handleUnload = () => {
      if (!endedRef.current && callIdRef.current) {
        const token = localStorage.getItem('portfolio_token');
        fetch('/api/call', {
          method: 'PATCH',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ callId: callIdRef.current, status: 'ended' }),
        }).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  const setupPeerConnection = useCallback(
    async (isVideo, isOfferer) => {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: isVideo
          ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
          : false,
      });

      localStreamRef.current = stream;
      if (isVideo && localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.muted = true;
        localVideoRef.current.play().catch(() => {});
      }

      const pc = new RTCPeerConnection(buildIceServers());
      pcRef.current = pc;

      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      // Add audio track
      stream.getAudioTracks().forEach((track) => pc.addTrack(track, stream));

      // Always negotiate a bidirectional sendrecv video channel so BOTH caller & callee
      // can upgrade Audio -> Video mid-call with zero renegotiation!
      const videoTrack = stream.getVideoTracks()[0] || null;
      if (isOfferer) {
        const dummyTrack = videoTrack ? null : createSilentCanvasVideoTrack();
        const initialTrack = videoTrack || dummyTrack;
        const videoTransceiver = pc.addTransceiver(initialTrack || 'video', {
          direction: 'sendrecv',
          streams: initialTrack ? [stream] : [],
        });
        videoSenderRef.current = videoTransceiver.sender;
        if (dummyTrack) {
          // Will be cleared to null right after createOffer/setLocalDescription
          videoTransceiver.__dummyTrack = dummyTrack;
        }
      } else if (videoTrack) {
        videoSenderRef.current = pc.addTrack(videoTrack, stream);
      }

      pc.ontrack = (event) => {
        const track = event.track;
        if (track && !remoteStream.getTracks().some((t) => t.id === track.id)) {
          remoteStream.addTrack(track);
        }
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((t) => {
            if (!remoteStream.getTracks().some((existing) => existing.id === t.id)) {
              remoteStream.addTrack(t);
            }
          });
        }

        // When the other device upgrades Audio -> Video, its video track fires 'unmute' immediately!
        if (track && track.kind === 'video') {
          track.onunmute = () => {
            setActiveCallType('video');
            playRemoteMedia();
          };
        }

        playRemoteMedia();
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          queueLocalCandidate(event.candidate.toJSON());
        }
      };

      const handleStateChange = () => {
        const conn = pc.connectionState;
        const ice = pc.iceConnectionState;
        if (conn === 'connected' || ice === 'connected' || ice === 'completed') {
          setStatus('connected');
          setErrorMsg('');
          playRemoteMedia();
        } else if (conn === 'failed' || ice === 'failed') {
          setErrorMsg('Network connection lost. Please try calling again.');
        } else if (conn === 'closed') {
          endCall(false);
        }
      };

      pc.onconnectionstatechange = handleStateChange;
      pc.oniceconnectionstatechange = handleStateChange;

      return pc;
    },
    [playRemoteMedia, queueLocalCandidate, endCall]
  );

  // Start outgoing call ONCE on mount
  useEffect(() => {
    if (mode !== 'outgoing' || startedRef.current) return;
    startedRef.current = true;

    const start = async () => {
      try {
        const isVideo = initialType === 'video';
        const pc = await setupPeerConnection(isVideo, true);
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);

        // Release dummy track immediately after SDP negotiation (keeps sendrecv channel open!)
        const vTransceiver = pc.getTransceivers().find((t) => t.__dummyTrack);
        if (vTransceiver?.__dummyTrack) {
          await vTransceiver.sender.replaceTrack(null);
          vTransceiver.__dummyTrack.stop();
          delete vTransceiver.__dummyTrack;
        }

        const target = targetUserRef.current;
        const res = await callAPI.startCall({
          targetUserId: target?._id || target?.id || null,
          callType: initialType,
          offer: { type: offer.type, sdp: offer.sdp },
        });

        if (endedRef.current) return;
        if (!res.success || !res.data?.id) {
          setErrorMsg(res.message || 'Could not start call.');
          return;
        }
        callIdRef.current = res.data.id;
        flushLocalCandidates();
      } catch (err) {
        if (!endedRef.current) {
          setErrorMsg(err?.message || 'Microphone/Camera permission denied.');
        }
      }
    };

    start();
    return () => {
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Accept incoming call
  const handleAcceptIncoming = async () => {
    try {
      setStatus('connecting');
      setErrorMsg('');

      if (remoteAudioRef.current) {
        remoteAudioRef.current.muted = false;
        remoteAudioRef.current.volume = 1.0;
      }

      const incoming = incomingCallRef.current;
      const isVideo = (incoming?.callType || initialType) === 'video';
      const pc = await setupPeerConnection(isVideo, false);

      if (incoming?.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(incoming.offer));
      }

      // Ensure callee's video transceiver negotiates a=sendrecv so callee can also switch Audio -> Video!
      let calleeDummyTrack = null;
      const videoTransceiver = pc
        .getTransceivers()
        .find((t) => t.receiver?.track?.kind === 'video' || t.sender?.track?.kind === 'video');
      if (videoTransceiver) {
        videoTransceiver.direction = 'sendrecv';
        videoSenderRef.current = videoTransceiver.sender;
        const existingLocalVideo = localStreamRef.current?.getVideoTracks()?.[0];
        if (existingLocalVideo) {
          await videoTransceiver.sender.replaceTrack(existingLocalVideo);
        } else {
          calleeDummyTrack = createSilentCanvasVideoTrack();
          if (calleeDummyTrack) {
            await videoTransceiver.sender.replaceTrack(calleeDummyTrack);
          }
        }
      }

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      if (calleeDummyTrack && videoSenderRef.current) {
        await videoSenderRef.current.replaceTrack(null);
        calleeDummyTrack.stop();
      }

      await callAPI.updateCall({
        callId: callIdRef.current,
        status: 'accepted',
        answer: { type: answer.type, sdp: answer.sdp },
      });

      const callerCandidates = Array.isArray(incoming?.callerCandidates)
        ? incoming.callerCandidates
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

  // Poll signaling state every 1.5s (answer, ICE candidates, hangup, AND Audio->Video upgrade!)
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

        // Sync if the other side upgraded Audio Call -> Video Call!
        if (call.callType === 'video') {
          setActiveCallType((prev) => (prev !== 'video' ? 'video' : prev));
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

  // Helper to get a camera stream reliably on mobile (supports exact facingMode + device cycling)
  const acquireVideoTrack = async (targetFacing) => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: targetFacing }, width: { ideal: 640 }, height: { ideal: 480 } },
      });
      return s.getVideoTracks()[0];
    } catch {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: targetFacing, width: { ideal: 640 }, height: { ideal: 480 } },
        });
        return s.getVideoTracks()[0];
      } catch {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cameras = devices.filter((d) => d.kind === 'videoinput');
        if (cameras.length > 1) {
          const picked = targetFacing === 'environment' ? cameras[cameras.length - 1] : cameras[0];
          const s = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: picked.deviceId } },
          });
          return s.getVideoTracks()[0];
        }
        const s = await navigator.mediaDevices.getUserMedia({ video: true });
        return s.getVideoTracks()[0];
      }
    }
  };

  // Toggle Camera ON/OFF — also seamlessly upgrades Audio Call -> Video Call!
  const toggleCamera = async () => {
    if (!pcRef.current || !localStreamRef.current) return;
    setErrorMsg('');

    const existingTracks = localStreamRef.current.getVideoTracks();

    // Case 1: Audio call (no video track yet) OR camera was stopped -> Turn camera ON & upgrade to Video Call!
    if (existingTracks.length === 0 || isCameraOff) {
      if (existingTracks.length > 0 && existingTracks[0].readyState === 'live') {
        existingTracks.forEach((t) => {
          t.enabled = true;
        });
        setIsCameraOff(false);
        setActiveCallType('video');
        return;
      }

      try {
        const newVideoTrack = await acquireVideoTrack(facingMode);
        if (!newVideoTrack) throw new Error('Camera unavailable.');

        // Remove any ended old video tracks
        existingTracks.forEach((t) => {
          t.stop();
          localStreamRef.current.removeTrack(t);
        });
        localStreamRef.current.addTrack(newVideoTrack);

        // Attach to pre-negotiated video sender
        let sender =
          videoSenderRef.current ||
          pcRef.current.getSenders().find((s) => s.track?.kind === 'video') ||
          pcRef.current
            .getTransceivers()
            .find((t) => t.receiver?.track?.kind === 'video')?.sender;

        if (sender) {
          videoSenderRef.current = sender;
          await sender.replaceTrack(newVideoTrack);
        }

        setIsCameraOff(false);
        setActiveCallType('video');

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
          localVideoRef.current.muted = true;
          localVideoRef.current.play().catch(() => {});
        }

        // Notify the other peer to switch UI to Video Call
        if (callIdRef.current) {
          callAPI.updateCall({ callId: callIdRef.current, callType: 'video' }).catch(() => {});
        }
      } catch (err) {
        setErrorMsg(err?.message || 'Could not access camera.');
      }
      return;
    }

    // Case 2: Camera is currently ON -> Mute/disable video track
    existingTracks.forEach((t) => {
      t.enabled = false;
    });
    setIsCameraOff(true);
  };

  // Mobile-safe Front / Back Camera Switch (stops old camera BEFORE opening new one!)
  const flipCamera = async () => {
    if (isFlipping || !localStreamRef.current || !pcRef.current || isCameraOff) return;
    setIsFlipping(true);
    setErrorMsg('');

    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    const sender =
      videoSenderRef.current ||
      pcRef.current.getSenders().find((s) => s.track?.kind === 'video');

    try {
      // CRITICAL FOR MOBILE: Release the current camera hardware BEFORE opening the other camera!
      const oldTracks = localStreamRef.current.getVideoTracks();
      oldTracks.forEach((t) => {
        t.stop();
        localStreamRef.current.removeTrack(t);
      });

      const newVideoTrack = await acquireVideoTrack(nextFacing);
      if (!newVideoTrack) throw new Error('Could not switch camera.');

      localStreamRef.current.addTrack(newVideoTrack);
      if (sender) {
        videoSenderRef.current = sender;
        await sender.replaceTrack(newVideoTrack);
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
        localVideoRef.current.muted = true;
        localVideoRef.current.play().catch(() => {});
      }

      setFacingMode(nextFacing);
    } catch {
      // Fallback: restore previous camera if device only has one camera
      try {
        const fallbackTrack = await acquireVideoTrack(facingMode);
        if (fallbackTrack && localStreamRef.current) {
          localStreamRef.current.addTrack(fallbackTrack);
          if (sender) await sender.replaceTrack(fallbackTrack);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
            localVideoRef.current.play().catch(() => {});
          }
        }
      } catch {
        // ignore
      }
      setErrorMsg('Only one camera detected or camera switch blocked.');
    } finally {
      setIsFlipping(false);
    }
  };

  const formatTime = (secs) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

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
      ? activeCallType === 'video'
        ? 'Incoming video call...'
        : 'Incoming audio call...'
      : status === 'connecting'
        ? 'Connecting...'
        : status === 'connected'
          ? formatTime(elapsed)
          : 'Ringing...';

  return (
    <div className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative w-full max-w-lg rounded-3xl overflow-hidden bg-neutral-950 border border-neutral-800 shadow-2xl text-white">
        <audio ref={remoteAudioRef} autoPlay playsInline />

        {/* Keep video elements mounted at all times so remote/local tracks attach immediately */}
        <div
          className={`relative h-[440px] sm:h-[500px] bg-neutral-900 flex items-center justify-center ${
            activeCallType === 'video' ? '' : 'hidden'
          }`}
        >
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
            className={`absolute top-4 right-4 w-28 h-36 rounded-2xl object-cover border border-white/20 bg-black shadow-lg ${
              isCameraOff ? 'opacity-30' : ''
            }`}
          />
          {status === 'connected' && (
            <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/60 text-xs font-mono">
              {formatTime(elapsed)}
            </div>
          )}
        </div>

        {activeCallType !== 'video' && (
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

        {needsAudioTap && (
          <button
            type="button"
            onClick={playRemoteMedia}
            className="w-full py-2.5 px-4 bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <FiVolume2 /> Tap here to enable call audio
          </button>
        )}

        {errorMsg && (
          <p className="px-6 py-2 text-xs text-center text-red-400 bg-red-950/50">{errorMsg}</p>
        )}

        {/* Controls Bar */}
        <div className="p-5 flex items-center justify-center gap-3 sm:gap-4 bg-neutral-950 border-t border-neutral-800/80">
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
                {activeCallType === 'video' ? <FiVideo /> : <FiPhone />}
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
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <FiMicOff /> : <FiMic />}
              </button>

              {/* Camera button always available — switches Audio Call -> Video Call anytime! */}
              <button
                onClick={toggleCamera}
                className={`w-12 h-12 rounded-full flex items-center justify-center text-lg transition-colors cursor-pointer ${
                  isCameraOff
                    ? 'bg-neutral-800 hover:bg-emerald-600 text-neutral-300 hover:text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
                aria-label={isCameraOff ? 'Switch to Video / Turn Camera On' : 'Turn Camera Off'}
                title={isCameraOff ? 'Switch to Video Call' : 'Turn Camera Off'}
              >
                {isCameraOff ? <FiVideoOff /> : <FiVideo />}
              </button>

              {!isCameraOff && (
                <button
                  onClick={flipCamera}
                  disabled={isFlipping}
                  className="w-12 h-12 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-lg transition-colors disabled:opacity-50 cursor-pointer"
                  aria-label="Switch front/back camera"
                  title="Switch Front / Back Camera"
                >
                  <FiRefreshCw className={isFlipping ? 'animate-spin' : ''} />
                </button>
              )}

              <button
                onClick={() => endCall(true)}
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center text-xl transition-transform hover:scale-105 cursor-pointer"
                aria-label="End call"
                title="End Call"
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
