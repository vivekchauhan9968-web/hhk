import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Film,
  Globe,
  Lock,
  Music2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { SOUND_PRESETS } from '../lib/seedReels';
import {
  formatPublishError,
  isVideoFile,
  probeVideoDuration,
  STUDIO_VISUAL_PRESETS,
} from '../lib/videoHelpers';
import {
  BulkQueueItem,
  UserProfile,
  VALIDATION_LIMITS,
  VisualPreset,
} from '../types/reel';

interface CreateReelModalProps {
  isOpen: boolean;
  currentUser: UserProfile | null;
  onClose: () => void;
  onPublishBatch: (items: BulkQueueItem[]) => Promise<void>;
  onSignInRequest: () => void;
  onOpenCreatorMode?: () => void;
}

type CreateSourceMode = 'upload' | 'visual';

export const CreateReelModal: React.FC<CreateReelModalProps> = ({
  isOpen,
  currentUser,
  onClose,
  onPublishBatch,
  onSignInRequest,
  onOpenCreatorMode,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sourceMode, setSourceMode] = useState<CreateSourceMode>('upload');
  const [fileName, setFileName] = useState('');
  const [localVideoUrl, setLocalVideoUrl] = useState<string | undefined>(undefined);
  const [durationSec, setDurationSec] = useState(15);
  const [caption, setCaption] = useState('');
  const [hashtagsText, setHashtagsText] = useState('reelpulse, creator');
  const [soundId, setSoundId] = useState(SOUND_PRESETS[0].id);
  const [visualPreset, setVisualPreset] = useState<VisualPreset>(STUDIO_VISUAL_PRESETS[0].id);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Revoke unused blob URL only if user cancels without publishing
  const publishedRef = useRef(false);
  const activeBlobRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    activeBlobRef.current = localVideoUrl;
  }, [localVideoUrl]);

  useEffect(() => {
    if (isOpen) {
      publishedRef.current = false;
      setErrorMsg(null);
    } else if (!publishedRef.current && activeBlobRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(activeBlobRef.current);
      setLocalVideoUrl(undefined);
      setFileName('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const selectedSound =
    SOUND_PRESETS.find((s) => s.id === soundId) || SOUND_PRESETS[0];
  const selectedVisual =
    STUDIO_VISUAL_PRESETS.find((p) => p.id === visualPreset) || STUDIO_VISUAL_PRESETS[0];

  const clearSelectedVideo = () => {
    if (localVideoUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(localVideoUrl);
    }
    setLocalVideoUrl(undefined);
    setFileName('');
    setDurationSec(15);
  };

  const handleVideoFile = async (file: File | undefined | null) => {
    if (!file) return;
    setErrorMsg(null);

    if (!isVideoFile(file)) {
      setErrorMsg('Please choose a valid video file (MP4, MOV, WebM, M4V, or MKV).');
      return;
    }

    if (localVideoUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(localVideoUrl);
    }

    const blobUrl = URL.createObjectURL(file);
    const cleanedTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    setFileName(file.name);
    setLocalVideoUrl(blobUrl);
    setSourceMode('upload');
    if (!caption.trim() && cleanedTitle) {
      setCaption(cleanedTitle.slice(0, VALIDATION_LIMITS.captionMax));
    }

    const probed = await probeVideoDuration(blobUrl, 15);
    setDurationSec(probed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (publishing) return;
    setErrorMsg(null);

    if (sourceMode === 'upload' && !localVideoUrl) {
      setErrorMsg('Select a video file or switch to Visual Motion Clip.');
      return;
    }

    const finalCaption =
      caption.trim().slice(0, VALIDATION_LIMITS.captionMax) ||
      (sourceMode === 'upload' ? 'New vertical video clip' : `${selectedVisual.label} motion reel`);

    const item: BulkQueueItem = {
      queueId: `user_create_${Date.now()}`,
      fileName: sourceMode === 'upload' ? fileName || 'upload.mp4' : `${visualPreset}.mp4`,
      localVideoUrl: sourceMode === 'upload' ? localVideoUrl : undefined,
      caption: finalCaption,
      hashtagsText,
      soundTitle: selectedSound.title,
      soundArtist: selectedSound.artist,
      durationSec,
      visualPreset,
      coverImage: sourceMode === 'visual' ? selectedVisual.cover : '',
      visibility,
    };

    setPublishing(true);
    try {
      await onPublishBatch([item]);
      publishedRef.current = true;
      setLocalVideoUrl(undefined);
      setFileName('');
      setCaption('');
      onClose();
    } catch (err) {
      setErrorMsg(formatPublishError(err));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-reel-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-white/15 shadow-2xl p-5 sm:p-6 space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="create-reel-title" className="text-lg font-display font-bold text-white">
              Upload or Create Video
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Upload a clip from your device or build a stylized visual reel.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenCreatorMode && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCreatorMode();
                }}
                className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white whitespace-nowrap"
              >
                Creator Mode
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close video creator"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Source Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#09090b] border border-white/10">
          <button
            type="button"
            onClick={() => {
              setSourceMode('upload');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
              sourceMode === 'upload'
                ? 'bg-[#fe2c55] text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Video</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSourceMode('visual');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
              sourceMode === 'visual'
                ? 'bg-[#fe2c55] text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Visual Motion Clip</span>
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {sourceMode === 'upload' ? (
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,.mp4,.mov,.webm,.m4v,.3gp,.mkv"
                className="hidden"
                onChange={(e) => {
                  void handleVideoFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />

              {localVideoUrl ? (
                <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#09090b] p-3">
                  <div className="w-20 aspect-[9/16] rounded-xl overflow-hidden bg-black border border-white/10 shrink-0">
                    <video
                      src={localVideoUrl}
                      className="w-full h-full object-cover"
                      muted
                      playsInline
                      autoPlay
                      loop
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-xs font-semibold text-white truncate">{fileName}</p>
                    <p className="text-[11px] text-zinc-400 font-mono-num">
                      Duration: {durationSec}s · Ready to publish
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white"
                      >
                        Replace File
                      </button>
                      <button
                        type="button"
                        onClick={clearSelectedVideo}
                        className="min-h-[36px] px-3 rounded-lg bg-transparent hover:bg-white/5 border border-white/10 text-xs text-zinc-300"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleVideoFile(e.dataTransfer.files?.[0]);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className="rounded-2xl border border-dashed border-white/25 hover:border-[#fe2c55]/70 bg-[#09090b] p-6 flex flex-col items-center justify-center text-center gap-3 cursor-pointer transition-colors"
                >
                  <div className="w-11 h-11 rounded-2xl bg-[#fe2c55]/15 border border-[#fe2c55]/30 flex items-center justify-center text-[#fe2c55]">
                    <Film className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-white">
                      Upload Video from Device
                    </p>
                    <p className="text-xs text-zinc-400">
                      Supports MP4, MOV, WebM, M4V · Auto-fits vertical 9:16 frame
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#fe2c55] text-xs font-semibold text-white">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Select Video File</span>
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#09090b] p-4 space-y-3">
              <div className="flex items-center gap-4">
                <div className="w-16 aspect-[9/16] rounded-xl overflow-hidden border border-white/10 shrink-0 bg-zinc-900">
                  {selectedVisual.cover ? (
                    <img
                      src={selectedVisual.cover}
                      alt={selectedVisual.label}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-zinc-800 via-[#fe2c55]/30 to-zinc-950 flex items-center justify-center">
                      <Sparkles className="w-4 h-4 text-[#fe2c55]" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">Visual Theme</span>
                    <select
                      value={visualPreset}
                      onChange={(e) => setVisualPreset(e.target.value as VisualPreset)}
                      className="w-full min-h-[42px] rounded-xl bg-[#141418] border border-white/10 px-3 text-xs text-white focus:outline-none focus:border-[#fe2c55]"
                    >
                      {STUDIO_VISUAL_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">
                      Duration ({durationSec}s)
                    </span>
                    <input
                      type="range"
                      min={5}
                      max={60}
                      step={1}
                      value={durationSec}
                      onChange={(e) => setDurationSec(Number(e.target.value))}
                      className="w-full accent-[#fe2c55] cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Caption */}
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Caption</span>
              <span className="font-mono-num">
                {caption.length}/{VALIDATION_LIMITS.captionMax}
              </span>
            </div>
            <textarea
              rows={2}
              maxLength={VALIDATION_LIMITS.captionMax}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Describe your clip..."
              className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55] resize-none"
            />
          </label>

          {/* Hashtags + Sound */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs text-zinc-400">Hashtags</span>
              <input
                type="text"
                value={hashtagsText}
                onChange={(e) => setHashtagsText(e.target.value)}
                placeholder="mobile, street, edit"
                className="w-full min-h-[42px] rounded-xl bg-[#09090b] border border-white/10 px-3 text-xs text-white focus:outline-none focus:border-[#fe2c55]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-zinc-400 flex items-center gap-1.5">
                <Music2 className="w-3.5 h-3.5 text-[#fe2c55]" />
                <span>Sound Track</span>
              </span>
              <select
                value={soundId}
                onChange={(e) => setSoundId(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-[#09090b] border border-white/10 px-3 text-xs text-white focus:outline-none focus:border-[#fe2c55]"
              >
                {SOUND_PRESETS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Visibility + Account status */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#09090b] border border-white/10 w-full sm:w-48">
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`min-h-[36px] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  visibility === 'public'
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Public</span>
              </button>
              <button
                type="button"
                onClick={() => setVisibility('private')}
                className={`min-h-[36px] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  visibility === 'private'
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Private</span>
              </button>
            </div>

            {!currentUser && (
              <button
                type="button"
                onClick={onSignInRequest}
                className="text-xs text-zinc-400 hover:text-white underline underline-offset-4 text-left sm:text-right"
              >
                Sign in with Google for cloud save
              </button>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={publishing || (sourceMode === 'upload' && !localVideoUrl)}
              className="min-h-[44px] px-6 rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] disabled:opacity-45 text-sm font-semibold text-white transition-colors"
            >
              {publishing ? 'Publishing...' : 'Publish to Feed'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
