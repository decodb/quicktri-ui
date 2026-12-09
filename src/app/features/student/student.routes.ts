import { Routes } from '@angular/router';
import { authGuard } from '../../core/auth/auth.guard';
import { studentGuard } from './student.guard';

export const STUDENT_ROUTES: Routes = [
    // Student pages (sign-in sends students to /quizzes)
    {
        path: 'quizzes',
        canActivate: [authGuard, studentGuard],
        loadComponent: () =>
            import('./pages/layout/layout.component').then((m) => m.LayoutComponent),
        children: [
            {
                path: '',
                title: 'Dashboard | Quicktri',
                loadComponent: () =>
                    import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
            },
        ],
    },
];