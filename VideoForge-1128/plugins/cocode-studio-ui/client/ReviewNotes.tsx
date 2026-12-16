import React, { useEffect, useRef, useState } from 'react';
import { MessageSquarePlus, Send, Trash2 } from 'lucide-react';
import { maxReviewNoteLength, maxReviewNotes, reviewTime, type VideoReview } from '../../../shared/review-timeline.js';

export type ReviewDraft = VideoReview['notes'];

export function ReviewNotes({ drafts, setDrafts, onCapture, onSeek, onSubmit, disabled, error }: {
  drafts: ReviewDraft;
  setDrafts: (notes: ReviewDraft) => void;
  onCapture: () => number | undefined;
  onSeek: (seconds: number) => void;
  onSubmit: () => Promise<void>;
  disabled: boolean;
  error?: string;
}) {
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (focusIndex !== null) field.current?.focus();
  }, [focusIndex]);
  const mark = () => {
    const time = onCapture();
    if (time === undefined) return;
    setFocusIndex(drafts.length);
    setDrafts([...drafts, { time, text: '' }]);
  };
  return <section className="review-notes" aria-label="时间点改稿">
    <div className="review-notes-header">
      <h3>改稿标记 <span>{drafts.length || ''}</span></h3>
      <button type="button" className="review-mark" onClick={mark} disabled={disabled || drafts.length >= maxReviewNotes}>
        <MessageSquarePlus size={15}/> 标记此刻
      </button>
    </div>
    {drafts.length === 0 ? <p className="review-note-hint">暂停在需要修改的画面，给 AI 留下具体意见。</p> :
      <>
        <div className="review-note-list">
          {drafts.map((note, index) => <div className="review-note" key={index}>
            <div>
              <button type="button" className="review-note-time" onClick={() => onSeek(note.time)}
                aria-label={`跳到 ${reviewTime(note.time)}`}>{reviewTime(note.time)}</button>
              <button type="button" className="review-remove-note" disabled={disabled} aria-label={`删除第 ${index + 1} 条标记`}
                onClick={() => {
                  setFocusIndex(null);
                  setDrafts(drafts.filter((_, i) => index !== i));
                }}><Trash2 size={14}/></button>
            </div>
            <textarea ref={index === focusIndex ? field : undefined} rows={2} readOnly={disabled}
              aria-label={`第 ${index + 1} 条改稿意见`} placeholder="这里要怎么改？"
              value={note.text} maxLength={maxReviewNoteLength}
              onChange={e => setDrafts(drafts.map((item, i) => i === index ? { ...item, text: e.target.value } : item))}/>
          </div>)}
        </div>
        <button type="button" className="review-submit" disabled={disabled || drafts.some(note => !note.text.trim())}
          onClick={() => void onSubmit()}><Send size={14}/> 提交改稿</button>
      </>}
    {error && <p className="review-error review-submit-error" role="alert">{error}</p>}
  </section>;
}
