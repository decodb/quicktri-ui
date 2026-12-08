import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, debounceTime, distinctUntilChanged, merge, switchMap, tap } from 'rxjs';
import {
  Difficulty,
  QuizListItem,
  QuizPhase,
  QuizService,
  QuizSortField,
  QuizzesQuery,
  QuizzesSummary,
  SortOrder,
} from '../services/quiz.service';
import { Category, CategoryService } from '../services/category.service';
import { PaginatedResponse } from '../../../shared/models/pagination.model';

type LoadState = 'loading' | 'ready' | 'error';
type QuickFilter = 'all' | 'upcoming' | 'live' | 'completed';

const DEFAULT_SORT = 'startTime:desc';
const DEFAULT_PAGE_SIZE = 15;
const CLOCK_TICK_MS = 30_000; // refresh "starts in..." labels twice a minute

@Component({
  selector: 'app-quiz-list',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, TitleCasePipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './quizzes.component.html',
  styleUrl: './quizzes.component.scss'
})
export class QuizzesComponent {
  private quizApi = inject(QuizService);
  private categoryApi = inject(CategoryService);

  readonly sortOptions = [
    { value: 'startTime:desc', label: 'Latest start' },
    { value: 'startTime:asc', label: 'Earliest start' },
    { value: 'createdAt:desc', label: 'Recently created' },
    { value: 'title:asc', label: 'Title A to Z' },
  ];
  readonly pageSizes = [15, 30, 50];
  readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  readonly quickFilters: { kind: QuickFilter; label: string; tone: string }[] = [
    { kind: 'all', label: 'All quizzes', tone: 'white' },
    { kind: 'upcoming', label: 'Upcoming', tone: 'mint' },
    { kind: 'live', label: 'Live now', tone: 'pink' },
    { kind: 'completed', label: 'Completed', tone: 'grey' },
  ];

  filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    phase: new FormControl<'' | QuizPhase>('', { nonNullable: true }),
    difficulty: new FormControl<'' | Difficulty>('', { nonNullable: true }),
    categoryId: new FormControl('', { nonNullable: true }),
    sort: new FormControl(DEFAULT_SORT, { nonNullable: true }),
  });
  pageSize = new FormControl(DEFAULT_PAGE_SIZE, { nonNullable: true });

  page = signal(1);
  state = signal<LoadState>('loading');
  result = signal<PaginatedResponse<QuizListItem> | null>(null);
  summary = signal<QuizzesSummary | null>(null);
  categories = signal<Category[]>([]);

  // ticks so labels and badges stay right while the page is open
  private now = signal(Date.now());

  items = computed(() => this.result()?.items ?? []);
  meta = computed(() => this.result()?.meta ?? null);
  rangeLabel = computed(() => {
    const meta = this.meta();
    if (!meta || meta.totalItems === 0) return '';
    const from = (meta.currentPage - 1) * meta.itemsPerPage + 1;
    const to = Math.min(meta.currentPage * meta.itemsPerPage, meta.totalItems);
    return `${from}\u2013${to} of ${meta.totalItems}`;
  });

  private load$ = new Subject<void>();

  constructor() {
    const { search, phase, difficulty, categoryId, sort } = this.filters.controls;

    // any filter change goes back to page 1; typing in search waits 300ms first
    merge(
      search.valueChanges.pipe(debounceTime(300), distinctUntilChanged()),
      phase.valueChanges,
      difficulty.valueChanges,
      categoryId.valueChanges,
      sort.valueChanges,
      this.pageSize.valueChanges,
    )
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.page.set(1);
        this.load$.next();
      });

    // switchMap drops the previous request if a newer one starts, so a slow
    // response can never overwrite a fresher one
    this.load$
      .pipe(
        tap(() => this.state.set('loading')),
        switchMap(() =>
          this.quizApi.getQuizzes(this.buildQuery()).pipe(
            catchError(() => {
              this.state.set('error');
              return EMPTY; // keep the stream alive so Retry works
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.result.set(result);
        this.state.set('ready');
      });

    const clock = setInterval(() => this.now.set(Date.now()), CLOCK_TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));

    this.load$.next();
    this.loadSummary();
    this.loadCategories();
  }

  // ---- Actions ------------------------------------------------------------

  goToPage(page: number): void {
    this.page.set(page);
    this.load$.next();
  }

  retry(): void {
    this.load$.next();
    this.loadSummary();
  }

  applyQuickFilter(kind: QuickFilter): void {
    this.filters.patchValue(
      {
        phase: kind === 'all' ? '' : kind,
        // soonest first reads better for "upcoming" and "live"
        sort: kind === 'upcoming' || kind === 'live' ? 'startTime:asc' : DEFAULT_SORT,
      },
      { emitEvent: false }, // one reload below, instead of one per control
    );
    this.page.set(1);
    this.load$.next();
  }

  clearFilters(): void {
    this.filters.reset(
      { search: '', phase: '', difficulty: '', categoryId: '', sort: DEFAULT_SORT },
      { emitEvent: false },
    );
    this.page.set(1);
    this.load$.next();
  }

  // ---- Template helpers ---------------------------------------------------

  isQuickActive(kind: QuickFilter): boolean {
    const phase = this.filters.getRawValue().phase;
    return kind === 'all' ? !phase : phase === kind;
  }

  statValue(kind: QuickFilter): number | null {
    const summary = this.summary();
    if (!summary) return null;
    return { all: summary.total, upcoming: summary.upcoming, live: summary.live, completed: summary.completed }[kind];
  }

  hasActiveFilters(): boolean {
    const { search, phase, difficulty, categoryId, sort } = this.filters.getRawValue();
    return !!search.trim() || !!phase || !!difficulty || !!categoryId || sort !== DEFAULT_SORT;
  }

  // worked out from the times, so a quiz flips from Upcoming to Live without a reload
  phaseOf(quiz: QuizListItem): QuizPhase {
    if (quiz.status === 'CANCELLED') return 'cancelled';

    const now = this.now();
    if (quiz.status === 'COMPLETED' || Date.parse(quiz.endTime) <= now) return 'completed';
    return Date.parse(quiz.startTime) <= now ? 'live' : 'upcoming';
  }

  phaseLabel(phase: QuizPhase): string {
    return { upcoming: 'Upcoming', live: 'Live', completed: 'Completed', cancelled: 'Cancelled' }[phase];
  }

  timeInfo(quiz: QuizListItem): string {
    const now = this.now();

    switch (this.phaseOf(quiz)) {
      case 'upcoming':
        return `Starts in ${this.span(Date.parse(quiz.startTime) - now)}`;
      case 'live':
        return `Ends in ${this.span(Date.parse(quiz.endTime) - now)}`;
      case 'completed':
        return `Ended ${this.span(now - Date.parse(quiz.endTime))} ago`;
      default:
        return 'Cancelled';
    }
  }

  durationLabel(quiz: QuizListItem): string {
    const minutes = Math.round((Date.parse(quiz.endTime) - Date.parse(quiz.startTime)) / 60000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  }

  // ---- Internals ----------------------------------------------------------

  // "19 min", "2 h 5 min", "3 d"
  private span(ms: number): string {
    const minutes = Math.max(1, Math.ceil(ms / 60000));
    if (minutes < 60) return `${minutes} min`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
      const rest = minutes % 60;
      return rest ? `${hours} h ${rest} min` : `${hours} h`;
    }

    return `${Math.floor(hours / 24)} d`;
  }

  private buildQuery(): QuizzesQuery {
    const { search, phase, difficulty, categoryId, sort } = this.filters.getRawValue();
    const [sortBy, order] = sort.split(':') as [QuizSortField, SortOrder];

    return {
      page: this.page(),
      limit: this.pageSize.value,
      search: search.trim() || undefined,
      phase: phase || undefined,
      difficulty: difficulty || undefined,
      categoryId: categoryId || undefined,
      sortBy,
      order,
    };
  }

  private loadSummary(): void {
    // the page works without the counts, so a failure here is ignored
    this.quizApi.getSummary().subscribe({
      next: (summary) => this.summary.set(summary),
      error: () => undefined,
    });
  }

  private loadCategories(): void {
    // the category filter simply stays empty if this fails
    this.categoryApi.getAll().subscribe({
      next: (categories) => this.categories.set(categories),
      error: () => undefined,
    });
  }
}