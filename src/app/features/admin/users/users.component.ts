import { DatePipe } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { EMPTY, Subject, catchError, debounceTime, distinctUntilChanged, merge, switchMap, tap } from 'rxjs';
import {
  AdminUser,
  AdminUsersService,
  SortOrder,
  UserRole,
  UserSortField,
  UserStatus,
  UsersQuery,
  UsersSummary,
} from '../services/user.service';
import { PaginatedResponse } from '../../../shared/models/pagination.model';

type LoadState = 'loading' | 'ready' | 'error';
type QuickFilter = 'all' | 'verified' | 'unverified' | 'admins';

const DEFAULT_SORT = 'joinedAt:desc';
const DEFAULT_PAGE_SIZE = 15;

@Component({
  selector: 'app-users',
  imports: [ReactiveFormsModule, DatePipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss'
})
export class UsersComponent {
  private usersApi = inject(AdminUsersService);

  readonly sortOptions = [
    { value: 'joinedAt:desc', label: 'Newest first' },
    { value: 'joinedAt:asc', label: 'Oldest first' },
    { value: 'firstName:asc', label: 'Name A to Z' },
    { value: 'firstName:desc', label: 'Name Z to A' },
    { value: 'lastActiveAt:desc', label: 'Recently active' },
  ];
  readonly pageSizes = [15, 30, 50];
  readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  readonly quickFilters: { kind: QuickFilter; label: string; tone: string }[] = [
    { kind: 'all', label: 'All users', tone: 'white' },
    { kind: 'verified', label: 'Verified', tone: 'mint' },
    { kind: 'unverified', label: 'Unverified', tone: 'yellow' },
    { kind: 'admins', label: 'Admins', tone: 'pink' },
  ];

  filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    status: new FormControl<'' | UserStatus>('', { nonNullable: true }),
    role: new FormControl<'' | UserRole>('', { nonNullable: true }),
    sort: new FormControl(DEFAULT_SORT, { nonNullable: true }),
  });
  pageSize = new FormControl(DEFAULT_PAGE_SIZE, { nonNullable: true });

  page = signal(1);
  state = signal<LoadState>('loading');
  result = signal<PaginatedResponse<AdminUser> | null>(null);
  summary = signal<UsersSummary | null>(null);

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
    const { search, status, role, sort } = this.filters.controls;

    // any filter change goes back to page 1; typing in search waits 300ms first
    merge(
      search.valueChanges.pipe(debounceTime(300), distinctUntilChanged()),
      status.valueChanges,
      role.valueChanges,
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
          this.usersApi.getUsers(this.buildQuery()).pipe(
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
    this.loadSummary();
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
        status: kind === 'verified' ? 'verified' : kind === 'unverified' ? 'unverified' : '',
        role: kind === 'admins' ? 'ADMIN' : '',
      },
      { emitEvent: false }, // one reload below, instead of one per control
    );
    this.page.set(1);
    this.load$.next();
  }

  clearFilters(): void {
    this.filters.reset({ search: '', status: '', role: '', sort: DEFAULT_SORT }, { emitEvent: false });
    this.page.set(1);
    this.load$.next();
  }

  // ---- Template helpers ---------------------------------------------------

  isQuickActive(kind: QuickFilter): boolean {
    const { status, role } = this.filters.getRawValue();
    switch (kind) {
      case 'all':        return !status && !role;
      case 'verified':   return status === 'verified' && !role;
      case 'unverified': return status === 'unverified' && !role;
      case 'admins':     return role === 'ADMIN' && !status;
    }
  }

  statValue(kind: QuickFilter): number | null {
    const summary = this.summary();
    if (!summary) return null;
    return { all: summary.total, verified: summary.verified, unverified: summary.unverified, admins: summary.admins }[kind];
  }

  hasActiveFilters(): boolean {
    const { search, status, role, sort } = this.filters.getRawValue();
    return !!search.trim() || !!status || !!role || sort !== DEFAULT_SORT;
  }

  initials(user: AdminUser): string {
    return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
  }

  // stable avatar colour per user, picked from the brand palette
  avatarTone(user: AdminUser): string {
    return ['mint', 'pink', 'yellow'][user.id.charCodeAt(0) % 3];
  }

  lastActive(iso: string | null): string {
    if (!iso) return 'Never';

    const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} min ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} h ago`;

    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} d ago`;

    return new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium' }).format(new Date(iso));
  }

  // ---- Internals ----------------------------------------------------------

  private buildQuery(): UsersQuery {
    const { search, status, role, sort } = this.filters.getRawValue();
    const [sortBy, order] = sort.split(':') as [UserSortField, SortOrder];

    return {
      page: this.page(),
      limit: this.pageSize.value,
      search: search.trim() || undefined,
      status: status || undefined,
      role: role || undefined,
      sortBy,
      order,
    };
  }

  private loadSummary(): void {
    // the page works without the counts, so a failure here is ignored
    this.usersApi.getSummary().subscribe({
      next: (summary) => this.summary.set(summary),
      error: () => undefined,
    });
  }
}