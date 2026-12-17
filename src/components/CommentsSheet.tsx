import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { Reel, ReelComment, UserProfile, VALIDATION_LIMITS } from '../types/reel';
import { CreatorAvatar } from './CreatorAvatar';

interface CommentsSheetProps {
  reel: Reel | null;
  comments: ReelComment[];
  loading: boolean;
  currentUser: UserProfile | null;
  inlinePanel?: boolean;
  onClose: () => void;
  onSubmitComment: (text: string) => Promise<void>;
  onSignInRequest: () => void;
}

export const CommentsSheet: React.FC<CommentsSheetProps> = ({
  reel,
  comments,
  loading,
  currentUser,
  inlinePanel = false,
  onClose,
  onSubmitComment,
  onSignInRequest,
}) => {
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!reel) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onSubmitComment(trimmed.slice(0, VALIDATION_LIMITS.commentMax));
      setDraft('');
    } finally {
      setSubmitting(false);
    }
  };

  const body = (
    <div className="flex flex-col h-full">
      {!inlinePanel && (
        <div className="pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>
      )}

      <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-display font-semibold text-white">
            Comments
          </h3>
          <span className="text-xs text-zinc-400 font-mono-num">
            {reel.commentsCount}
          </span>
        </div>
        {!inlinePanel && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {loading ? (
          <p className="text-sm text-zinc-400 py-8 text-center">Loading comments...</p>
        ) : comments.length === 0 ? (
          <p className="text-sm text-zinc-400 py-8 text-center">
            No comments yet. Start the conversation below.
          </p>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="flex items-start gap-3">
              <CreatorAvatar
                src={comment.authorAvatar}
                name={comment.authorName}
                size="sm"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-zinc-200 truncate">
                    @{comment.authorHandle}
                  </span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className="text-zinc-500 whitespace-nowrap">
                    {comment.createdAtLabel || 'Just now'}
                  </span>
                </div>
                <p className="text-sm text-zinc-100 leading-relaxed break-words">
                  {comment.text}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-white/10 p-4 bg-[#111115]">
        {currentUser || reel.isStarter ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={VALIDATION_LIMITS.commentMax}
                placeholder="Add a comment..."
                className="flex-1 min-h-[44px] rounded-xl bg-white/5 border border-white/10 px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#fe2c55]"
              />
              <button
                type="submit"
                disabled={!draft.trim() || submitting}
                aria-label="Send comment"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#fe2c55] disabled:bg-zinc-800 disabled:text-zinc-500 text-white flex items-center justify-center transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-between text-[11px] text-zinc-500 px-1">
              <span>{currentUser ? `Posting as @${currentUser.handle}` : 'Posting locally · Sign in to sync'}</span>
              <span className="font-mono-num">
                {draft.length}/{VALIDATION_LIMITS.commentMax}
              </span>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={onSignInRequest}
            className="w-full min-h-[44px] rounded-xl bg-[#fe2c55] hover:bg-[#e6234a] text-white text-sm font-semibold transition-colors"
          >
            Sign in with Google to comment
          </button>
        )}
      </div>
    </div>
  );

  if (inlinePanel) {
    return (
      <aside className="h-full rounded-2xl border border-white/10 bg-[#111115] overflow-hidden flex flex-col">
        {body}
      </aside>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Comments drawer"
    >
      <div
        className="w-full max-w-lg h-[72vh] rounded-t-3xl bg-[#141418] border-t border-white/10 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {body}
      </div>
    </div>
  );
};
