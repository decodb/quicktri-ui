import { Routes } from '@angular/router';
import { adminGuard } from './admin.guard';
import { authGuard } from '../../core/auth/auth.guard';

export const ADMIN_ROUTES: Routes = [
    // Admin pages
    {
        path: 'admin',
        //canActivate: [authGuard, adminGuard],
        loadComponent: () =>
            import('./layout/layout.component').then((m) => m.LayoutComponent),
        children: [
            { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
            {
                path: 'dashboard',
                title: 'Dashboard | Quicktri',
                loadComponent: () =>
                    import('./dashboard/dashboard.component').then((m) => m.DashboardComponent),
            },
            {
                path: 'quizzes',
                title: 'Quizzes | Quicktri',
                loadComponent: () =>
                    import('./quizzes/quizzes.component').then((m) => m.QuizzesComponent),
            },
            {
                path: 'quizzes/new',
                title: 'Create quiz | Quicktri',
                loadComponent: () =>
                    import('./create-quiz/create-quiz.component').then((m) => m.CreateQuizComponent),
            },
            {
                path: 'quizzes/:id',
                title: 'Quiz details | Quicktri',
                loadComponent: () =>
                    import('./quiz-detail/quiz-detail.component').then((m) => m.QuizDetailComponent),
            },
            {
                path: 'categories',
                title: 'Categories | Quicktri',
                loadComponent: () =>
                    import('./categories/categories.component').then((m) => m.CategoriesComponent),
            },
            {
                path: 'leaderboards',
                title: 'Leaderboards | Quicktri',
                loadComponent: () =>
                    import('./leaderboards/leaderboards.component').then((m) => m.LeaderboardsComponent),
            },
            {
                path: 'users',
                title: 'Users | Quicktri',
                loadComponent: () =>
                    import('./users/users.component').then((m) => m.UsersComponent),
            },
        ],
    },
];