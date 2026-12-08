import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';

interface NavItem {
  label: string;
  icon: string;
  path: string;
  exact?: boolean;
  excludes?: string[];
}

const DESKTOP_MIN_WIDTH = 1024; // keep in sync with $desktop (64rem) in the SCSS

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss'
})
export class LayoutComponent implements OnDestroy {
  private auth = inject(AuthService);
  private router = inject(Router);

  user = this.auth.user;
  menuOpen = signal(false);
  currentUrl = signal(this.router.url);

  initials = computed(() => {
    const u = this.user();
    return u ? `${u.firstName.charAt(0)}${u.lastName.charAt(0)}`.toUpperCase() : '';
  });

  navItems: NavItem[] = [
    { label: 'Dashboard', icon: 'grid-outline', path: '/admin/dashboard', exact: true },
    // "Create quiz" lives under /admin/quizzes/new, so Quizzes must not light up for it
    { label: 'Quizzes', icon: 'list-outline', path: '/admin/quizzes', excludes: ['/admin/quizzes/new'] },
    { label: 'Create quiz', icon: 'add-circle-outline', path: '/admin/quizzes/new' },
    { label: 'Categories', icon: 'apps-outline', path: '/admin/categories' },
    { label: 'Leaderboards', icon: 'trophy-outline', path: '/admin/leaderboards' },
    { label: 'Users', icon: 'people-outline', path: '/admin/users' },
  ];

  constructor() {
    // keep the active link in sync and close the drawer after every navigation
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
        this.closeMenu();
      });

    // stop the page behind the open drawer from scrolling
    effect(() => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = this.menuOpen() ? 'hidden' : '';
      }
    });
  }

  isActive(item: NavItem): boolean {
    const url = this.currentUrl().split('?')[0];

    if (item.exact) return url === item.path;

    const excluded = item.excludes?.some((e) => url === e || url.startsWith(`${e}/`));
    return !excluded && (url === item.path || url.startsWith(`${item.path}/`));
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  logout(): void {
    this.auth.logout().subscribe(); // clears the session, then the service routes to /sign-in
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMenu();
  }

  // resizing from phone to desktop while the drawer is open would leave scrolling locked
  @HostListener('window:resize')
  onResize(): void {
    if (window.innerWidth >= DESKTOP_MIN_WIDTH) {
      this.closeMenu();
    }
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }
}