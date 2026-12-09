import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PaginatedResponse } from '../../../shared/models/pagination.model';

export type CategorySortField = 'name' | 'quizCount';
export type SortOrder = 'asc' | 'desc';

// plain dropdown entry (create quiz, quizzes filter)
export interface Category {
  id: string;
  name: string;
}

// admin categories page
export interface CategoryOverviewItem {
  id: string;
  name: string;
  triviaId: number;
  quizCount: number;
}

export interface CategoriesQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy: CategorySortField;
  order: SortOrder;
}

export interface CategorySyncResult {
  total: number;
  added: number;
}

export interface CategoryAvailability {
  categoryId: string;
  total: number;
  easy: number;
  medium: number;
  hard: number;
}

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/categories`;

  getAll(): Observable<Category[]> {
    return this.http.get<Category[]>(this.baseUrl);
  }

  getOverview(query: CategoriesQuery): Observable<PaginatedResponse<CategoryOverviewItem>> {
    let params = new HttpParams();

    // undefined values are skipped, so empty filters never reach the URL
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }

    return this.http.get<PaginatedResponse<CategoryOverviewItem>>(`${this.baseUrl}/overview`, { params });
  }

  sync(): Observable<CategorySyncResult> {
    return this.http.post<CategorySyncResult>(`${this.baseUrl}/sync`, {});
  }

  getAvailability(id: string): Observable<CategoryAvailability> {
    return this.http.get<CategoryAvailability>(`${this.baseUrl}/${id}/availability`);
  }
}