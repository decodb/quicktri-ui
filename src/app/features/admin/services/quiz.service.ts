import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PaginatedResponse } from '../../../shared/models/pagination.model';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type QuizPhase = 'upcoming' | 'live' | 'completed' | 'cancelled';
export type QuizSortField = 'startTime' | 'createdAt' | 'title';
export type SortOrder = 'asc' | 'desc';

// ---- create ---------------------------------------------------------------
export interface CreateQuizPayload {
  title: string;
  description?: string;
  categoryId: string;
  difficulty: Difficulty;
  numberOfQuestions: number;
  startTime: string; // ISO 8601, UTC
  endTime: string;
}

export interface CreatedQuiz {
  id: string;
  title: string;
  description: string | null;
  difficulty: Difficulty;
  numberOfQuestions: number;
  startTime: string;
  endTime: string;
  status: string;
  createdAt: string;
  category: { id: string; name: string };
  // 'failed' means the quiz was saved but its emails could not be queued
  notifications: 'scheduled' | 'failed';
}

// ---- list -----------------------------------------------------------------
export interface QuizListItem {
  id: string;
  title: string;
  description: string | null;
  difficulty: Difficulty;
  numberOfQuestions: number;
  startTime: string;
  endTime: string;
  status: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  phase: QuizPhase;
  createdAt: string;
  category: { id: string; name: string };
}

export interface QuizQuestion {
  id: string;
  text: string;
  type: 'MCQ' | 'TRUE_FALSE';
  options: string[];
  correctAnswer: string;
}

export interface QuizDetail extends QuizListItem {
  createdBy: { firstName: string; lastName: string };
  questions: QuizQuestion[];
  participants: number;
}

export interface QuizzesSummary {
  total: number;
  upcoming: number;
  live: number;
  completed: number;
  cancelled: number;
}

export interface QuizzesQuery {
  page: number;
  limit: number;
  search?: string;
  phase?: QuizPhase;
  difficulty?: Difficulty;
  categoryId?: string;
  sortBy: QuizSortField;
  order: SortOrder;
}

@Injectable({ providedIn: 'root' })
export class QuizService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/quizzes`;

  create(payload: CreateQuizPayload): Observable<CreatedQuiz> {
    return this.http.post<CreatedQuiz>(this.baseUrl, payload);
  }

  getQuizzes(query: QuizzesQuery): Observable<PaginatedResponse<QuizListItem>> {
    let params = new HttpParams();

    // undefined values are skipped, so empty filters never reach the URL
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }

    return this.http.get<PaginatedResponse<QuizListItem>>(this.baseUrl, { params });
  }

  getById(id: string): Observable<QuizDetail> {
    return this.http.get<QuizDetail>(`${this.baseUrl}/${id}`);
  }

  getSummary(): Observable<QuizzesSummary> {
    return this.http.get<QuizzesSummary>(`${this.baseUrl}/summary`);
  }
}