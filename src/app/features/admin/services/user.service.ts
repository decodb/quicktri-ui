import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PaginatedResponse } from '../../../shared/models/pagination.model';
import { environment } from '../../../../environments/environment';

export type UserRole = 'STUDENT' | 'ADMIN';
export type UserStatus = 'verified' | 'unverified';
export type UserSortField = 'joinedAt' | 'firstName' | 'email' | 'lastActiveAt';
export type SortOrder = 'asc' | 'desc';

export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  isVerified: boolean;
  joinedAt: string;
  lastActiveAt: string | null;
  avatarUrl: string | null;
}

export interface UsersSummary {
  total: number;
  verified: number;
  unverified: number;
  admins: number;
}

export interface UsersQuery {
  page: number;
  limit: number;
  search?: string;
  role?: UserRole;
  status?: UserStatus;
  sortBy: UserSortField;
  order: SortOrder;
}

@Injectable({ providedIn: 'root' })
export class AdminUsersService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/user`; // matches the backend @Controller('user')

  getUsers(query: UsersQuery): Observable<PaginatedResponse<AdminUser>> {
    let params = new HttpParams();

    // undefined values are skipped, so empty filters never reach the URL
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }

    return this.http.get<PaginatedResponse<AdminUser>>(this.baseUrl, { params });
  }

  getSummary(): Observable<UsersSummary> {
    return this.http.get<UsersSummary>(`${this.baseUrl}/summary`);
  }
}
