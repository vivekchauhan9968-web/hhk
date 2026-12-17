import React, { useEffect, useRef, useState } from 'react';
import { Heart, Music2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../lib/soundEngine';
import { Reel, VisualPreset } from '../types/reel';
import { ReelActionRail } from './ReelActionRail';

interface HeartBurst {
  id: number;
  x: number;
  y: number;
}

interface ReelVideoPlayerProps {
  reel: Reel;
  isActive: boolean;
  isMuted: boolean;
  isLiked: boolean;
  isBookmarked: boolean;
  isFollowing: boolean;
  isOwnReel: boolean;
  onLike: () => void;
  onDoubleTapLike: () => void;
  onComment: () => void;
  onBookmark: () => void;
  onShare: () => void;
  onFollow: () => void;
  onToggleMute: () => void;
  onAuthorClick: () => void;
  onHashtagClick: (tag: string) => void;
}

const PRESET_GRADIENTS: Record<VisualPreset, [string, string, string]> = {
  'tokyo-rain': ['#0f172a', '#7c2d12', '#09090b'],
  'espresso-craft': ['#1c1917', '#78350f', '#09090b'],
  'skate-golden': ['#27272a', '#c2410c', '#09090b'],
  'synth-studio': ['#18181b', '#9f1239', '#09090b'],
  'alpine-trail': ['#0f172a', '#1e3a8a', '#09090b'],
  'pottery-wheel': ['#18181b', '#57534e', '#09090b'],
  'noir-motion': ['#09090b', '#27272a', '#18181b'],
  'amber-pulse': ['#1c1917', '#b45309', '#09090b'],
  'cobalt-drift': ['#09090b', '#1d4ed8', '#172554'],
};

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const ReelVideoPlayer: React.FC<ReelVideoPlayerProps> = ({
  reel,
  isActive,
  isMuted,
  isLiked,
  isBookmarked,
  isFollowing,
  isOwnReel,
  onLike,
  onDoubleTapLike,
  onComment,
  onBookmark,
  onShare,
  onFollow,
  onToggleMute,
  onAuthorClick,
  onHashtagClick,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const lastTapRef = useRef<number>(0);
  const singleTapTimerRef = useRef<number | null>(null);
  const elapsedRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [durationSec, setDurationSec] = useState(reel.durationSec || 15);
  const [hearts, setHearts] = useState<HeartBurst[]>([]);
  const [playFlash, setPlayFlash] = useState<'play' | 'pause' | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const hasPlayableLocalVideo = Boolean(reel.localVideoUrl) && !videoError;

  // Reset playback state when reel changes
  useEffect(() => {
    elapsedRef.current = 0;
    setElapsedSec(0);
    setDurationSec(reel.durationSec || 15);
    setVideoError(false);
  }, [reel.id, reel.durationSec, reel.localVideoUrl]);

  // Reset playback state when active state changes
  useEffect(() => {
    if (isActive) {
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  }, [isActive]);

  // Load cover image for canvas motion renderer
  useEffect(() => {
    if (hasPlayableLocalVideo || !reel.coverImage) {
      setImageLoaded(false);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) {
        imageRef.current = img;
        setImageLoaded(true);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        imageRef.current = null;
        setImageLoaded(false);
      }
    };
    img.src = reel.coverImage;
    return () => {
      cancelled = true;
    };
  }, [reel.coverImage, hasPlayableLocalVideo]);

  // Control native <video> if present
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !hasPlayableLocalVideo) return;
    vid.muted = isMuted;
    if (isActive && isPlaying) {
      void vid.play().catch(() => {
        // Browser autoplay guard fallback
      });
    } else {
      vid.pause();
    }
  }, [isActive, isPlaying, isMuted, hasPlayableLocalVideo]);

  // Control procedural Web Audio groove for visual reels
  useEffect(() => {
    if (hasPlayableLocalVideo) return;
    if (isActive && isPlaying && !isMuted) {
      soundEngine.start(reel.visualPreset);
    } else if (isActive) {
      soundEngine.stop();
    }
    return () => {
      if (isActive) {
        soundEngine.stop();
      }
    };
  }, [isActive, isPlaying, isMuted, hasPlayableLocalVideo, reel.visualPreset]);

  // 60fps Canvas Motion Renderer for curated/visual reels
  useEffect(() => {
    if (hasPlayableLocalVideo) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTimestamp = performance.now();
    let lastUiSync = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTimestamp) / 1000);
      lastTimestamp = now;

      if (isActive && isPlaying) {
        elapsedRef.current = (elapsedRef.current + dt) % durationSec;
        if (now - lastUiSync >= 250) {
          lastUiSync = now;
          setElapsedSec(elapsedRef.current);
        }
      }

      const w = canvas.width;
      const h = canvas.height;
      const progress = elapsedRef.current / Math.max(1, durationSec);
      const wavePhase = now * 0.0022;

      ctx.clearRect(0, 0, w, h);

      if (imageRef.current && imageLoaded) {
        const img = imageRef.current;
        // Subtle Ken Burns motion loop
        const zoom = 1.04 + Math.sin(progress * Math.PI) * 0.07;
        const panX = Math.sin(progress * Math.PI * 2) * 14;
        const panY = Math.cos(progress * Math.PI) * 10;

        const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const canvasAspect = w / h;
        let drawW = w;
        let drawH = h;
        if (imgAspect > canvasAspect) {
          drawH = h * zoom;
          drawW = drawH * imgAspect;
        } else {
          drawW = w * zoom;
          drawH = drawW / imgAspect;
        }
        const dx = (w - drawW) / 2 + panX;
        const dy = (h - drawH) / 2 + panY;
        ctx.drawImage(img, dx, dy, drawW, drawH);
      } else {
        const [c1, c2, c3] = PRESET_GRADIENTS[reel.visualPreset] || PRESET_GRADIENTS['noir-motion'];
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, c1);
        grad.addColorStop(0.55, c2);
        grad.addColorStop(1, c3);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Kinetic concentric ribbons for procedural clips
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const r = 90 + i * 52 + Math.sin(wavePhase + i * 0.8) * 18;
          ctx.beginPath();
          ctx.arc(w * 0.5, h * 0.44, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Subtle audio equalizer shimmer along the lower edge when playing & unmuted
      if (isActive && isPlaying && !isMuted) {
        ctx.save();
        const barCount = 24;
        const barW = 4;
        const gap = 5;
        const startX = 20;
        const baseY = h - 188;
        ctx.fillStyle = 'rgba(254, 44, 85, 0.72)';
        for (let i = 0; i < barCount; i++) {
          const amp = 4 + Math.abs(Math.sin(wavePhase * 3.1 + i * 0.65)) * 16;
          ctx.fillRect(startX + i * (barW + gap), baseY - amp, barW, amp);
        }
        ctx.restore();
      }

      if (isActive && isPlaying) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [isActive, isPlaying, isMuted, imageLoaded, durationSec, hasPlayableLocalVideo, reel.visualPreset]);

  const handleStageTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    const tapX = e.clientX - rect.left;
    const tapY = e.clientY - rect.top;

    if (now - lastTapRef.current < 260) {
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      const burstId = now;
      setHearts((prev) => [...prev.slice(-4), { id: burstId, x: tapX, y: tapY }]);
      window.setTimeout(() => {
        setHearts((prev) => prev.filter((h) => h.id !== burstId));
      }, 700);
      onDoubleTapLike();
      return;
    }

    lastTapRef.current = now;
    singleTapTimerRef.current = window.setTimeout(() => {
      setIsPlaying((prev) => {
        const next = !prev;
        setPlayFlash(next ? 'play' : 'pause');
        window.setTimeout(() => setPlayFlash(null), 500);
        return next;
      });
    }, 240);
  };

  const handleSeek = (nextSec: number) => {
    elapsedRef.current = nextSec;
    setElapsedSec(nextSec);
    if (videoRef.current && hasPlayableLocalVideo) {
      videoRef.current.currentTime = nextSec;
    }
  };

  return (
    <div className="relative w-full h-full bg-[#09090b] overflow-hidden select-none">
      {/* Interactive Stage */}
      <div
        onClick={handleStageTap}
        className="absolute inset-0 cursor-pointer"
        role="button"
        tabIndex={0}
        aria-label={`Play or pause reel by @${reel.authorHandle}. Double tap to like.`}
        onKeyDown={(e) => {
          if (e.key === ' ') {
            e.preventDefault();
            setIsPlaying((p) => !p);
          }
        }}
      >
        {hasPlayableLocalVideo ? (
          <video
            ref={videoRef}
            src={reel.localVideoUrl}
            className="w-full h-full object-cover"
            playsInline
            autoPlay={isActive && isPlaying}
            loop
            muted={isMuted}
            onCanPlay={(e) => {
              if (isActive && isPlaying) {
                void e.currentTarget.play().catch(() => {
                  // Browser autoplay guard fallback
                });
              }
            }}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) {
                setDurationSec(Math.max(1, Math.round(d)));
              }
            }}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              elapsedRef.current = t;
              setElapsedSec(t);
            }}
            onError={() => {
              setVideoError(true);
            }}
          />
        ) : (
          <canvas
            ref={canvasRef}
            width={540}
            height={960}
            className="w-full h-full object-cover block"
          />
        )}

        {videoError && (
          <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-20 rounded-xl bg-black/70 border border-white/15 px-3 py-1.5 text-[11px] text-zinc-200 whitespace-nowrap">
            Video format unavailable — playing visual track
          </div>
        )}

        {/* Top subtle vignette & mute quick pill */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />

        {/* Bottom measured contrast scrim */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

        {/* Paused or Flash center indicator */}
        {(!isPlaying || playFlash) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white shadow-xl">
              {playFlash === 'play' || isPlaying ? (
                <Play className="w-7 h-7 fill-white translate-x-0.5" />
              ) : (
                <Pause className="w-7 h-7 fill-white" />
              )}
            </div>
          </div>
        )}

        {/* Double-tap heart burst */}
        {hearts.map((burst) => (
          <div
            key={burst.id}
            style={{ left: burst.x, top: burst.y }}
            className="pointer-events-none absolute animate-heart-burst z-20"
          >
            <Heart className="w-20 h-20 fill-[#fe2c55] text-[#fe2c55] drop-shadow-[0_6px_24px_rgba(254,44,85,0.65)]" />
          </div>
        ))}
      </div>

      {/* Quick Top-Right Sound Toggle for fast thumb/desktop reach */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleMute();
        }}
        aria-label={isMuted ? 'Unmute reel sound' : 'Mute reel sound'}
        className="absolute top-16 right-4 z-20 min-h-[44px] min-w-[44px] rounded-full bg-black/40 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/60 transition-colors"
      >
        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>

      {/* Bottom-Left Metadata & Caption Overlay */}
      <div className="absolute bottom-5 left-4 right-20 z-20 space-y-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onAuthorClick}
            className="text-sm font-display font-bold text-white hover:underline tracking-tight truncate max-w-[200px]"
          >
            @{reel.authorHandle}
          </button>
          <span aria-hidden="true" className="text-zinc-400 text-xs">·</span>
          <span className="text-xs text-zinc-300 font-mono-num">
            {formatTime(elapsedSec)} / {formatTime(durationSec)}
          </span>
        </div>

        <p className="text-[14px] leading-snug text-zinc-100 line-clamp-2 drop-shadow-sm">
          {reel.caption}
        </p>

        {reel.hashtags.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-zinc-200/90">
            {reel.hashtags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onHashtagClick(tag)}
                className="hover:text-[#fe2c55] transition-colors whitespace-nowrap"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        {/* Scrolling Sound Track Line */}
        <div className="flex items-center gap-2 pt-0.5 text-xs text-zinc-200 max-w-[250px] overflow-hidden">
          <Music2 className="w-3.5 h-3.5 shrink-0 text-[#fe2c55]" />
          <div className="overflow-hidden whitespace-nowrap flex-1">
            <div className={`inline-block ${isPlaying ? 'animate-marquee' : ''}`}>
              <span className="mr-8">
                {reel.soundTitle} — {reel.soundArtist}
              </span>
              <span aria-hidden="true" className="mr-8">
                {reel.soundTitle} — {reel.soundArtist}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right-Side Action Rail */}
      <div className="absolute bottom-5 right-3 z-20">
        <ReelActionRail
          reel={reel}
          isLiked={isLiked}
          isBookmarked={isBookmarked}
          isFollowing={isFollowing}
          isOwnReel={isOwnReel}
          isMuted={isMuted}
          isPlaying={isPlaying}
          onLike={onLike}
          onComment={onComment}
          onBookmark={onBookmark}
          onShare={onShare}
          onFollow={onFollow}
          onToggleMute={onToggleMute}
          onAuthorClick={onAuthorClick}
        />
      </div>

      {/* Bottom Interactive Scrub Bar */}
      <div className="absolute inset-x-0 bottom-0 z-20 px-2 pb-0.5">
        <input
          type="range"
          min={0}
          max={Math.max(1, durationSec)}
          step={0.1}
          value={Math.min(durationSec, elapsedSec)}
          onChange={(e) => handleSeek(parseFloat(e.target.value))}
          onClick={(e) => e.stopPropagation()}
          aria-label="Seek video timeline"
          className="w-full h-1.5 appearance-none bg-white/20 rounded-full accent-[#fe2c55] cursor-pointer"
        />
      </div>
    </div>
  );
};
