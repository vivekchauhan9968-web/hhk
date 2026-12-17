import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Film,
  Layers,
  Lock,
  Globe,
  Plus,
  Sparkles,
  Trash2,
  Upload,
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

interface BulkStudioViewProps {
  currentUser: UserProfile | null;
  onPublishBatch: (items: BulkQueueItem[]) => Promise<void>;
  onSignInRequest: () => void;
  onSwitchToUserMode?: () => void;
  onLockDeveloperMode?: () => void;
}

const MAX_QUEUE_CLIPS = 12;

export const BulkStudioView: React.FC<BulkStudioViewProps> = ({
  currentUser,
  onPublishBatch,
  onSignInRequest,
  onSwitchToUserMode,
  onLockDeveloperMode,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [queue, setQueue] = useState<BulkQueueItem[]>([]);
  const [batchSoundId, setBatchSoundId] = useState(SOUND_PRESETS[0].id);
  const [batchHashtags, setBatchHashtags] = useState('reelpulse, mobile, studio');
  const [batchVisibility, setBatchVisibility] = useState<'public' | 'private'>('public');
  const [publishing, setPublishing] = useState(false);
  const [publishedBanner, setPublishedBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const selectedSound =
    SOUND_PRESETS.find((s) => s.id === batchSoundId) || SOUND_PRESETS[0];

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorBanner(null);
    setPublishedBanner(null);

    const remainingSlots = Math.max(0, MAX_QUEUE_CLIPS - queue.length);
    if (remainingSlots === 0) {
      setErrorBanner(`Queue limit reached (${MAX_QUEUE_CLIPS} clips max per batch).`);
      return;
    }

    const picked = Array.from(files);
    const validVideos = picked.filter(isVideoFile);
    const skippedCount = picked.length - validVideos.length;
    const accepted = validVideos.slice(0, remainingSlots);

    if (accepted.length === 0) {
      setErrorBanner('No supported video files detected. Choose MP4, MOV, WebM, M4V, or MKV files.');
      return;
    }

    if (skippedCount > 0 || validVideos.length > remainingSlots) {
      setErrorBanner(
        skippedCount > 0
          ? `Skipped ${skippedCount} non-video ${skippedCount === 1 ? 'file' : 'files'}.`
          : `Added ${accepted.length} clips (${MAX_QUEUE_CLIPS} clip batch limit).`,
      );
    }

    const baseLen = queue.length;
    const newItems: BulkQueueItem[] = accepted.map((file, idx) => {
      const url = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      return {
        queueId: `q_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        fileName: file.name,
        localVideoUrl: url,
        caption: cleanName.slice(0, VALIDATION_LIMITS.captionMax) || `Clip ${baseLen + idx + 1}`,
        hashtagsText: batchHashtags,
        soundTitle: selectedSound.title,
        soundArtist: selectedSound.artist,
        durationSec: 15,
        visualPreset: selectedSound.preset,
        coverImage: '',
        visibility: batchVisibility,
      };
    });

    setQueue((prev) => [...prev, ...newItems]);

    // Probe real video durations asynchronously
    newItems.forEach((item) => {
      if (!item.localVideoUrl) return;
      void probeVideoDuration(item.localVideoUrl, 15).then((realDuration) => {
        setQueue((prev) =>
          prev.map((qItem) =>
            qItem.queueId === item.queueId ? { ...qItem, durationSec: realDuration } : qItem,
          ),
        );
      });
    });
  };

  const handleAddSampleBatch = (count: number) => {
    setErrorBanner(null);
    setPublishedBanner(null);

    const remainingSlots = Math.max(0, MAX_QUEUE_CLIPS - queue.length);
    if (remainingSlots === 0) {
      setErrorBanner(`Queue limit reached (${MAX_QUEUE_CLIPS} clips max per batch).`);
      return;
    }

    const addCount = Math.min(count, remainingSlots);
    const sampleCaptions = [
      'Late-night city motion test shot at 60fps on mobile.',
      'Quick studio transition sequence with analog pulse.',
      'Golden hour street cut ready for batch release.',
    ];
    const next: BulkQueueItem[] = Array.from({ length: addCount }).map((_, i) => {
      const preset = STUDIO_VISUAL_PRESETS[(queue.length + i) % STUDIO_VISUAL_PRESETS.length];
      return {
        queueId: `q_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        fileName: `studio_cut_${queue.length + i + 1}.mp4`,
        caption: sampleCaptions[(queue.length + i) % sampleCaptions.length],
        hashtagsText: batchHashtags,
        soundTitle: selectedSound.title,
        soundArtist: selectedSound.artist,
        durationSec: 12 + (i % 4) * 3,
        visualPreset: preset.id,
        coverImage: preset.cover,
        visibility: batchVisibility,
      };
    });
    setQueue((prev) => [...prev, ...next]);
  };

  const applyBatchDefaultsToAll = () => {
    setQueue((prev) =>
      prev.map((item) => ({
        ...item,
        soundTitle: selectedSound.title,
        soundArtist: selectedSound.artist,
        hashtagsText: batchHashtags,
        visibility: batchVisibility,
      })),
    );
  };

  const updateItem = (queueId: string, patch: Partial<BulkQueueItem>) => {
    setQueue((prev) =>
      prev.map((item) => (item.queueId === queueId ? { ...item, ...patch } : item)),
    );
  };

  const removeItem = (queueId: string) => {
    setQueue((prev) => {
      const target = prev.find((item) => item.queueId === queueId);
      if (target?.localVideoUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.localVideoUrl);
      }
      return prev.filter((item) => item.queueId !== queueId);
    });
  };

  const handlePublishAll = async () => {
    if (queue.length === 0 || publishing) return;
    setPublishing(true);
    setPublishedBanner(null);
    setErrorBanner(null);
    try {
      const count = queue.length;
      await onPublishBatch(queue);
      setQueue([]);
      setPublishedBanner(`Published ${count} ${count === 1 ? 'reel' : 'reels'} to the live feed.`);
    } catch (error) {
      setErrorBanner(formatPublishError(error));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:pb-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-bold tracking-tight text-white">
            Creator Mode Studio
          </h1>
          <p className="text-sm text-zinc-400">
            Upload one or multiple vertical clips, apply shared sound &amp; hashtags, and publish to the feed.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!currentUser && (
            <button
              type="button"
              onClick={onSignInRequest}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
            >
              Sign in with Google to sync to cloud
            </button>
          )}
          {onLockDeveloperMode && (
            <button
              type="button"
              onClick={onLockDeveloperMode}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Lock className="w-3.5 h-3.5 text-[#fe2c55]" />
              <span>Lock</span>
            </button>
          )}
          {onSwitchToUserMode && (
            <button
              type="button"
              onClick={onSwitchToUserMode}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#fe2c55]" />
              <span>Back to Feed</span>
            </button>
          )}
        </div>
      </div>

      {publishedBanner && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{publishedBanner}</span>
        </div>
      )}

      {errorBanner && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Upload Dropzone + Quick Batch Generator */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilesSelected(e.dataTransfer.files);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className="md:col-span-2 rounded-2xl border border-dashed border-white/20 hover:border-[#fe2c55]/70 bg-[#141418] p-6 flex flex-col items-center justify-center text-center gap-3 cursor-pointer transition-colors min-h-[168px]"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,.mp4,.mov,.webm,.m4v,.3gp,.mkv"
            multiple
            className="hidden"
            onChange={(e) => {
              handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="w-12 h-12 rounded-2xl bg-[#fe2c55]/15 border border-[#fe2c55]/30 flex items-center justify-center text-[#fe2c55]">
            <Upload className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-white">
              Upload Videos (MP4, WebM, MOV)
            </p>
            <p className="text-xs text-zinc-400">
              Queue up to 12 clips at once · Vertical 9:16 framing auto-fitted
            </p>
          </div>
          <span className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#fe2c55] text-xs font-semibold text-white">
            <Upload className="w-3.5 h-3.5" />
            <span>Choose Video Files</span>
          </span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#141418] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="w-4 h-4 text-[#fe2c55]" />
              <span>Instant Batch Deck</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              No video files handy? Queue stylized motion reels with procedural audio right away.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => handleAddSampleBatch(3)}
              className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-4 py-2 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#fe2c55]" />
              <span>Add 3 Studio Clips</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddSampleBatch(1)}
              className="w-full min-h-[44px] rounded-xl bg-transparent hover:bg-white/5 border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add 1 Clip</span>
            </button>
          </div>
        </div>
      </div>

      {/* Batch Defaults Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#141418] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-display font-semibold text-white">
            Batch Defaults
          </h2>
          <button
            type="button"
            disabled={queue.length === 0}
            onClick={applyBatchDefaultsToAll}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-white transition-colors whitespace-nowrap"
          >
            Apply to All ({queue.length})
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs text-zinc-400">Default Sound Track</span>
            <select
              value={batchSoundId}
              onChange={(e) => setBatchSoundId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#09090b] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-[#fe2c55]"
            >
              {SOUND_PRESETS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} — {s.artist}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs text-zinc-400">Batch Hashtags</span>
            <input
              type="text"
              value={batchHashtags}
              onChange={(e) => setBatchHashtags(e.target.value)}
              placeholder="street, motion, studio"
              className="w-full min-h-[44px] rounded-xl bg-[#09090b] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-[#fe2c55]"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs text-zinc-400 block">Visibility</span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#09090b] border border-white/10">
              <button
                type="button"
                onClick={() => setBatchVisibility('public')}
                className={`min-h-[36px] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  batchVisibility === 'public'
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Public</span>
              </button>
              <button
                type="button"
                onClick={() => setBatchVisibility('private')}
                className={`min-h-[36px] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  batchVisibility === 'private'
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Private</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Active Queue List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-display font-semibold text-white">
            Upload Queue <span className="text-zinc-400 font-mono-num">({queue.length})</span>
          </h2>
          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => void handlePublishAll()}
              disabled={publishing}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] disabled:opacity-50 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              {publishing ? 'Publishing Batch...' : `Publish All (${queue.length})`}
            </button>
          )}
        </div>

        {queue.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#111115] p-8 text-center space-y-2">
            <Film className="w-7 h-7 text-zinc-500 mx-auto" />
            <p className="text-sm font-medium text-zinc-300">Your batch queue is empty</p>
            <p className="text-xs text-zinc-500">
              Drop local videos above or add studio clips to prepare a bulk release.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {queue.map((item, idx) => (
              <div
                key={item.queueId}
                className="rounded-2xl border border-white/10 bg-[#141418] p-4 flex flex-col sm:flex-row gap-4"
              >
                {/* Vertical 9:16 mini preview */}
                <div className="w-24 aspect-[9/16] rounded-xl bg-zinc-900 border border-white/10 overflow-hidden shrink-0 relative self-start">
                  {item.localVideoUrl ? (
                    <video
                      src={item.localVideoUrl}
                      className="w-full h-full object-cover"
                      muted
                      playsInline
                    />
                  ) : item.coverImage ? (
                    <img
                      src={item.coverImage}
                      alt={item.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-zinc-800 via-[#fe2c55]/25 to-zinc-950 flex items-center justify-center text-xs font-mono-num text-zinc-300">
                      #{idx + 1}
                    </div>
                  )}
                </div>

                {/* Metadata editor */}
                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-zinc-400 truncate">
                      <span>Clip {idx + 1}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-num">{item.fileName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.queueId)}
                      aria-label={`Remove clip ${idx + 1}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-white/5 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <textarea
                      rows={2}
                      maxLength={VALIDATION_LIMITS.captionMax}
                      value={item.caption}
                      onChange={(e) => updateItem(item.queueId, { caption: e.target.value })}
                      placeholder="Write a caption for this clip..."
                      className="w-full rounded-xl bg-[#09090b] border border-white/10 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55] resize-none"
                    />
                    <div className="flex justify-between text-[11px] text-zinc-500 mt-1">
                      <span>Sound: {item.soundTitle}</span>
                      <span className="font-mono-num">
                        {item.caption.length}/{VALIDATION_LIMITS.captionMax}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={item.hashtagsText}
                      onChange={(e) => updateItem(item.queueId, { hashtagsText: e.target.value })}
                      placeholder="Hashtags (comma separated)"
                      className="min-h-[40px] rounded-xl bg-[#09090b] border border-white/10 px-3 text-xs text-white focus:outline-none focus:border-[#fe2c55]"
                    />
                    <select
                      value={item.visualPreset}
                      onChange={(e) =>
                        updateItem(item.queueId, {
                          visualPreset: e.target.value as VisualPreset,
                          coverImage:
                            STUDIO_VISUAL_PRESETS.find((p) => p.id === e.target.value)?.cover || '',
                        })
                      }
                      className="min-h-[40px] rounded-xl bg-[#09090b] border border-white/10 px-3 text-xs text-white focus:outline-none focus:border-[#fe2c55]"
                    >
                      {STUDIO_VISUAL_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          Visual Grade: {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
