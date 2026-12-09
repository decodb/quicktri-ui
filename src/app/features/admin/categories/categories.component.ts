import { Component, CUSTOM_ELEMENTS_SCHEMA, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, debounceTime, distinctUntilChanged, merge, switchMap, tap } from 'rxjs';
import {
  CategoriesQuery,
  CategoryAvailability,
  CategoryOverviewItem,
  CategoryService,
  CategorySortField,
  CategorySyncResult,
  SortOrder,
} from '../services/category.service';
import { PaginatedResponse } from '../../../shared/models/pagination.model';

type LoadState = 'loading' | 'ready' | 'error';
type SyncState = 'idle' | 'syncing' | 'done' | 'error';

type AvailabilityState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: CategoryAvailability };

const DEFAULT_SORT = 'name:asc';
const DEFAULT_PAGE_SIZE = 15;

@Component({
  selector: 'app-categories',
  imports: [ReactiveFormsModule, RouterLink],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.scss'
})
export class CategoriesComponent {
  private categoryApi = inject(CategoryService);

  readonly sortOptions = [
    { value: 'name:asc', label: 'Name A to Z' },
    { value: 'name:desc', label: 'Name Z to A' },
    { value: 'quizCount:desc', label: 'Most used' },
    { value: 'quizCount:asc', label: 'Least used' },
  ];
  readonly pageSizes = [15, 30, 50];
  readonly skeletonCards = [1, 2, 3, 4, 5, 6];

  filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    sort: new FormControl(DEFAULT_SORT, { nonNullable: true }),
  });
  pageSize = new FormControl(DEFAULT_PAGE_SIZE, { nonNullable: true });

  page = signal(1);
  state = signal<LoadState>('loading');
  result = signal<PaginatedResponse<CategoryOverviewItem> | null>(null);

  // per-category "how many questions exist" lookups, keyed by category id
  availability = signal<Record<string, AvailabilityState>>({});

  syncState = signal<SyncState>('idle');
  syncResult = signal<CategorySyncResult | null>(null);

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
    const { search, sort } = this.filters.controls;

    // any filter change goes back to page 1; typing in search waits 300ms first
    merge(
      search.valueChanges.pipe(debounceTime(300), distinctUntilChanged()),
      sort.valueChanges,
      this.pageSize.valueChanges,
    )
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.page.set(1);
        this.load$.next();
      });

    // switchMap drops the previous request if a newer one starts
    this.load$
      .pipe(
        tap(() => this.state.set('loading')),
        switchMap(() =>
          this.categoryApi.getOverview(this.buildQuery()).pipe(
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

    this.load$.next();
  }

  // ---- Actions ------------------------------------------------------------

  goToPage(page: number): void {
    this.page.set(page);
    this.load$.next();
  }

  retry(): void {
    this.load$.next();
  }

  clearSearch(): void {
    this.filters.reset({ search: '', sort: DEFAULT_SORT }, { emitEvent: false });
    this.page.set(1);
    this.load$.next();
  }

  hasActiveFilters(): boolean {
    const { search, sort } = this.filters.getRawValue();
    return !!search.trim() || sort !== DEFAULT_SORT;
  }

  // pulls the latest category list from Open Trivia DB
  syncCategories(): void {
    if (this.syncState() === 'syncing') return;

    this.syncState.set('syncing');
    this.syncResult.set(null);

    this.categoryApi.sync().subscribe({
      next: (result) => {
        this.syncResult.set(result);
        this.syncState.set('done');
        this.availability.set({}); // old counts may be out of date now
        this.load$.next();
      },
      error: () => this.syncState.set('error'),
    });
  }

  // asks Open Trivia DB how many questions a category holds for each difficulty
  checkAvailability(category: CategoryOverviewItem): void {
    if (this.availability()[category.id]?.status === 'loading') return;

    this.setAvailability(category.id, { status: 'loading' });

    this.categoryApi.getAvailability(category.id).subscribe({
      next: (data) => this.setAvailability(category.id, { status: 'ready', data }),
      error: () => this.setAvailability(category.id, { status: 'error' }),
    });
  }

  // ---- Template helpers ---------------------------------------------------

  // Open Trivia DB names look like "Entertainment: Video Games"
  group(name: string): string | null {
    const index = name.indexOf(': ');
    return index > 0 ? name.slice(0, index) : null;
  }

  title(name: string): string {
    const index = name.indexOf(': ');
    return index > 0 ? name.slice(index + 2) : name;
  }

  // stable colour per category, from the brand palette
  tone(category: CategoryOverviewItem): string {
    return ['mint', 'pink', 'yellow'][category.triviaId % 3];
  }

  // ---- Internals ----------------------------------------------------------

  private setAvailability(id: string, value: AvailabilityState): void {
    this.availability.update((current) => ({ ...current, [id]: value }));
  }

  private buildQuery(): CategoriesQuery {
    const { search, sort } = this.filters.getRawValue();
    const [sortBy, order] = sort.split(':') as [CategorySortField, SortOrder];

    return {
      page: this.page(),
      limit: this.pageSize.value,
      search: search.trim() || undefined,
      sortBy,
      order,
    };
  }
}