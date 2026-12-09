import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, switchMap, tap } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { DashboardOverview, DashboardQuiz, DashboardService } from '../services/dashboard.service';
import { PHASE_LABELS, formatCountdown, formatSpan, quizPhase, timeAgo } from '../utils/quiz-time.util';
import { QuizPhase } from '../services/quiz.service';

type LoadState = 'loading' | 'ready' | 'error';

const CLOCK_TICK_MS = 1000;
const POLL_MS = 60_000; // quiet background refresh while the page stays open
const MIN_RELOAD_GAP_MS = 15_000; // stops a clock-skew refresh loop
const REMINDER_LEAD_MS = 15 * 60 * 1000; // must match the backend

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, TitleCasePipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent {
  private dashboardApi = inject(DashboardService);
  private auth = inject(AuthService);

  readonly skeletonRows = [1, 2, 3];

  state = signal<LoadState>('loading');
  data = signal<DashboardOverview | null>(null);
  refreshing = signal(false); // true while a manual refresh is running

  // ticks every second so countdowns and badges stay right
  now = signal(Date.now());

  firstName = computed(() => this.auth.user()?.firstName ?? '');
  greeting = computed(() => {
    const hour = new Date(this.now()).getHours();
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  });

  private load$ = new Subject<{ silent: boolean }>();
  private lastLoadedAt = Date.now();

  constructor() {
    this.load$
      .pipe(
        tap(({ silent }) => {
          if (!silent) this.refreshing.set(true);
          if (!this.data()) this.state.set('loading');
        }),
        // switchMap drops an older request if a newer one starts
        switchMap(({ silent }) =>
          this.dashboardApi.getOverview().pipe(
            catchError(() => {
              this.refreshing.set(false);
              // a failed background refresh keeps the numbers already on screen
              if (!silent || !this.data()) this.state.set('error');
              return EMPTY; // keep the stream alive so Retry works
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((data) => {
        this.data.set(data);
        this.state.set('ready');
        this.refreshing.set(false);
        this.lastLoadedAt = Date.now();
      });

    const clock = setInterval(() => {
      this.now.set(Date.now());
      this.refreshIfPhaseChanged();
    }, CLOCK_TICK_MS);
    const poll = setInterval(() => this.load$.next({ silent: true }), POLL_MS);

    inject(DestroyRef).onDestroy(() => {
      clearInterval(clock);
      clearInterval(poll);
    });

    this.load$.next({ silent: false });
  }

  // ---- Actions ------------------------------------------------------------

  refresh(): void {
    this.load$.next({ silent: false });
  }

  // ---- Template helpers ---------------------------------------------------

  phaseOf(quiz: DashboardQuiz): QuizPhase {
    return quizPhase(quiz, this.now());
  }

  phaseLabel(phase: QuizPhase): string {
    return PHASE_LABELS[phase];
  }

  clockLabel(quiz: DashboardQuiz): string {
    return this.phaseOf(quiz) === 'live' ? 'Ends in' : this.phaseOf(quiz) === 'upcoming' ? 'Starts in' : 'Ended';
  }

  clockValue(quiz: DashboardQuiz): string {
    switch (this.phaseOf(quiz)) {
      case 'live':
        return formatCountdown(Date.parse(quiz.endTime) - this.now());
      case 'upcoming':
        return formatCountdown(Date.parse(quiz.startTime) - this.now());
      default:
        return '\u2013';
    }
  }

  // "Reminder email goes out at 22:22" / "Ends at 23:07"
  note(quiz: DashboardQuiz): string {
    const phase = this.phaseOf(quiz);
    const time = (ms: number) => new Intl.DateTimeFormat('en-ZA', { hour: '2-digit', minute: '2-digit' }).format(ms);

    if (phase === 'live') return `Ends at ${time(Date.parse(quiz.endTime))}`;
    if (phase === 'upcoming') {
      const reminderAt = Date.parse(quiz.startTime) - REMINDER_LEAD_MS;
      return reminderAt > this.now()
        ? `Reminder email goes out at ${time(reminderAt)}`
        : 'The 15-minute reminder time has passed';
    }
    return 'This quiz has finished';
  }

  // "Starts in 19 min" / "Ends in 12 min"
  relative(quiz: DashboardQuiz): string {
    const now = this.now();
    return this.phaseOf(quiz) === 'live'
      ? `Ends in ${formatSpan(Date.parse(quiz.endTime) - now)}`
      : `Starts in ${formatSpan(Date.parse(quiz.startTime) - now)}`;
  }

  endedAgo(quiz: DashboardQuiz): string {
    return `Ended ${timeAgo(quiz.endTime, this.now())}`.replace('Ended Just now', 'Ended just now');
  }

  joined(iso: string): string {
    return timeAgo(iso, this.now());
  }

  initials(first: string, last: string): string {
    return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
  }

  // stable avatar colour per user, picked from the brand palette
  avatarTone(id: string): string {
    return ['mint', 'pink', 'yellow'][id.charCodeAt(0) % 3];
  }

  // ---- Internals ----------------------------------------------------------

  // when the big card's quiz changes phase (Upcoming -> Live -> Completed) the lists
  // and counts are stale, so fetch fresh ones, at most once every 15 seconds
  private refreshIfPhaseChanged(): void {
    const featured = this.data()?.featured;
    if (!featured) return;

    const changed = this.phaseOf(featured) !== featured.phase;
    if (changed && Date.now() - this.lastLoadedAt > MIN_RELOAD_GAP_MS) {
      this.lastLoadedAt = Date.now(); // blocks repeats until the response arrives
      this.load$.next({ silent: true });
    }
  }
}