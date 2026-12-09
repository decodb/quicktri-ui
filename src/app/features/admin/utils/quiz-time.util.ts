// Small time helpers for quiz screens. The dashboard uses them now; the quiz list and
// the quiz detail page can import them too instead of keeping their own copies.

import { QuizPhase } from '../services/quiz.service'; // adjust path

export const PHASE_LABELS: Record<QuizPhase, string> = {
  upcoming: 'Upcoming',
  live: 'Live',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

// worked out from the times, so a quiz flips from Upcoming to Live without a reload
export function quizPhase(quiz: { status: string; startTime: string; endTime: string }, now: number): QuizPhase {
  if (quiz.status === 'CANCELLED') return 'cancelled';
  if (quiz.status === 'COMPLETED' || Date.parse(quiz.endTime) <= now) return 'completed';
  return Date.parse(quiz.startTime) <= now ? 'live' : 'upcoming';
}

// "19 min", "2 h 5 min", "3 d"
export function formatSpan(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  }

  return `${Math.floor(hours / 24)} d`;
}

// a ticking "19:42" under an hour, otherwise the same as formatSpan
export function formatCountdown(ms: number): string {
  if (ms >= 3_600_000) return formatSpan(ms);

  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function timeAgo(iso: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} d ago`;

  return new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium' }).format(new Date(iso));
}
