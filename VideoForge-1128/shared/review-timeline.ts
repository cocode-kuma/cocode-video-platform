import { z } from 'zod';

export const maxReviewNotes = 12;
export const maxReviewNoteLength = 500;
export const videoReviewSchema = z.object({
  sourceJobId: z.uuid(),
  notes: z.array(z.object({
    time: z.number().nonnegative().max(600),
    text: z.string().trim().min(1).max(maxReviewNoteLength),
  })).min(1).max(maxReviewNotes),
});
export type VideoReview = z.infer<typeof videoReviewSchema>;

export function reviewTime(seconds: number) {
  const ms = Math.round(Math.max(0, seconds) * 1000);
  return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}

export function reviewPrompt(notes: VideoReview['notes']) {
  const timeline = [...notes].sort((a, b) => a.time - b.time)
    .map(({ time, text }) => `[${reviewTime(time)}] ${text}`).join('\n');
  return '请在这版已交付的成片和对应工程上改稿。先查看所标时间的画面和相邻动作，保留本次未要求修改的内容。修改后核对对应时间点，再交付更新后的成片。\n\n' + timeline;
}
