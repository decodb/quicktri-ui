import { DatePipe, TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, map, startWith, switchMap, tap, combineLatest } from 'rxjs';
import { QuizDetail, QuizService } from '../services/quiz.service';

type LoadState = 'loading' | 'ready' | 'missing' | 'error';

@Component({
  selector: 'app-quiz-detail',
  imports: [RouterLink, DatePipe, TitleCasePipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './quiz-detail.component.html',
  styleUrl: './quiz-detail.component.scss'
})
export class QuizDetailComponent {
  private quizApi = inject(QuizService);

  readonly letters = 'ABCD';

  state = signal<LoadState>('loading');
  quiz = signal<QuizDetail | null>(null);
  showAnswers = signal(false);

  private retry$ = new Subject<void>();

  constructor() {
    const id$ = inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id')!));

    combineLatest([id$, this.retry$.pipe(startWith(undefined))])
      .pipe(
        tap(() => this.state.set('loading')),
        switchMap(([id]) =>
          this.quizApi.getById(id).pipe(
            catchError((err: HttpErrorResponse) => {
              // 400 = the id in the URL is not a valid UUID
              this.state.set(err.status === 404 || err.status === 400 ? 'missing' : 'error');
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((quiz) => {
        this.quiz.set(quiz);
        this.state.set('ready');
      });
  }

  retry(): void {
    this.retry$.next();
  }

  toggleAnswers(): void {
    this.showAnswers.update((show) => !show);
  }
}