import { Routes } from '@angular/router';
import { AUTH_ROUTES } from './core/auth/auth.routes';
import { PUBLIC_ROUTES } from './core/layout/public.routes';
import { ADMIN_ROUTES } from './features/admin/admin.routes';
import { STUDENT_ROUTES } from './features/student/student.routes';

export const routes: Routes = [
    ...AUTH_ROUTES,
    ...PUBLIC_ROUTES,
    ...ADMIN_ROUTES,
    ...STUDENT_ROUTES
];
