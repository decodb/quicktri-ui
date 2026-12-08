import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CreatedQuiz, Difficulty, QuizService } from '../services/quiz.service';
import { Category, CategoryService } from '../services/category.service';

type SubmitState = 'idle' | 'loading' | 'success' | 'error';
type CategoriesState = 'loading' | 'ready' | 'error';
type ControlName =
  | 'title'
  | 'description'
  | 'categoryId'
  | 'difficulty'
  | 'numberOfQuestions'
  | 'startTime'
  | 'endTime';

interface SubmitError {
  tone: 'warning' | 'danger';
  title: string;
  message: string;
}

const MIN_QUESTIONS = 1;
const MAX_QUESTIONS = 50; // Open Trivia DB returns at most 50 per request
const REMINDER_LEAD_MS = 15 * 60 * 1000; // must match the backend

const pad = (n: number) => String(n).padStart(2, '0');

// <input type="datetime-local"> wants "YYYY-MM-DDTHH:mm" in LOCAL time
function toLocalInputValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// "   " must not count as a title
const notBlank: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  String(control.value ?? '').trim() ? null : { required: true };

// group-level rules about the schedule
const scheduleValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const start = group.get('startTime')?.value as string;
  const end = group.get('endTime')?.value as string;
  const errors: ValidationErrors = {};

  if (start && new Date(start).getTime() <= Date.now()) {
    errors['startInPast'] = true;
  }
  if (start && end && new Date(end).getTime() <= new Date(start).getTime()) {
    errors['endBeforeStart'] = true;
  }

  return Object.keys(errors).length ? errors : null;
};

@Component({
  selector: 'app-create-quiz',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './create-quiz.component.html',
  styleUrl: './create-quiz.component.scss'
})
export class CreateQuizComponent implements OnInit {
  private quizService = inject(QuizService);
  private categoryService = inject(CategoryService);

  readonly maxQuestions = MAX_QUESTIONS;
  readonly timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  readonly minDateTime = toLocalInputValue(new Date());

  readonly difficulties: { value: Difficulty; label: string; tone: string }[] = [
    { value: 'EASY', label: 'Easy', tone: 'easy' },
    { value: 'MEDIUM', label: 'Medium', tone: 'medium' },
    { value: 'HARD', label: 'Hard', tone: 'hard' },
  ];

  categories = signal<Category[]>([]);
  categoriesState = signal<CategoriesState>('loading');

  submitState = signal<SubmitState>('idle');
  submitError = signal<SubmitError | null>(null);
  created = signal<CreatedQuiz | null>(null);

  form = this.buildForm();

  // reactive copy of the form so the "what happens next" panel updates as you type
  private formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  summary = computed(() => {
    const value = this.formValue();
    const start = this.parseDate(value.startTime);
    const end = this.parseDate(value.endTime);

    const durationMin = start && end && end > start ? Math.round((end.getTime() - start.getTime()) / 60000) : null;
    const reminderAt = start ? new Date(start.getTime() - REMINDER_LEAD_MS) : null;

    return {
      questions: value.numberOfQuestions ?? 0,
      difficulty: this.difficultyLabel(value.difficulty),
      category: this.categories().find((c) => c.id === value.categoryId)?.name ?? null,
      durationMin,
      reminderAt,
      reminderSkipped: !!reminderAt && reminderAt.getTime() <= Date.now(),
    };
  });

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.categoriesState.set('loading');

    this.categoryService.getAll().subscribe({
      next: (categories) => {
        this.categories.set(categories);
        this.categoriesState.set('ready');
      },
      error: () => this.categoriesState.set('error'),
    });
  }

  // ---- Template helpers ---------------------------------------------------

  invalid(controlName: ControlName): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  hasError(controlName: ControlName, errorName: string): boolean {
    const control = this.form.controls[controlName];
    return control.hasError(errorName) && (control.dirty || control.touched);
  }

  scheduleError(errorName: 'startInPast' | 'endBeforeStart', controlName: 'startTime' | 'endTime'): boolean {
    const control = this.form.controls[controlName];
    return this.form.hasError(errorName) && (control.dirty || control.touched);
  }

  step(delta: number): void {
    const control = this.form.controls.numberOfQuestions;
    const next = Math.min(MAX_QUESTIONS, Math.max(MIN_QUESTIONS, (Number(control.value) || MIN_QUESTIONS) + delta));
    control.setValue(next);
    control.markAsDirty();
  }

  durationLabel(minutes: number): string {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  }

  // ---- Actions ------------------------------------------------------------

  onSubmit(): void {
    if (this.submitState() === 'loading') return;

    // re-run validators so "start must be in the future" is judged against the current time
    this.form.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.submitError.set(null);
    this.submitState.set('loading');

    this.quizService
      .create({
        title: value.title.trim(),
        description: value.description.trim() || undefined,
        categoryId: value.categoryId,
        difficulty: value.difficulty,
        numberOfQuestions: Number(value.numberOfQuestions),
        startTime: new Date(value.startTime).toISOString(), // local picker value -> UTC
        endTime: new Date(value.endTime).toISOString(),
      })
      .subscribe({
        next: (quiz) => {
          this.created.set(quiz);
          this.submitState.set('success');
        },
        error: (err: HttpErrorResponse) => {
          // the category was deleted since the page loaded: refresh the list
          if (err.status === 404) {
            this.form.controls.categoryId.reset('');
            this.loadCategories();
          }
          this.submitError.set(this.toSubmitError(err));
          this.submitState.set('error');
        },
      });
  }

  createAnother(): void {
    this.created.set(null);
    this.submitError.set(null);
    this.submitState.set('idle');
    this.form.reset(this.defaultValues());
  }

  // ---- Internals ----------------------------------------------------------

  // sensible default window: starts in about an hour and runs for 30 minutes
  private defaultValues() {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    start.setMinutes(Math.ceil(start.getMinutes() / 5) * 5, 0, 0);
    const end = new Date(start.getTime() + 30 * 60 * 1000);

    return {
      title: '',
      description: '',
      categoryId: '',
      difficulty: 'EASY' as Difficulty,
      numberOfQuestions: 10,
      startTime: toLocalInputValue(start),
      endTime: toLocalInputValue(end),
    };
  }

  private buildForm() {
    const defaults = this.defaultValues();

    return new FormGroup(
      {
        title: new FormControl(defaults.title, { nonNullable: true, validators: [notBlank, Validators.maxLength(120)] }),
        description: new FormControl(defaults.description, { nonNullable: true, validators: [Validators.maxLength(500)] }),
        categoryId: new FormControl(defaults.categoryId, { nonNullable: true, validators: [Validators.required] }),
        difficulty: new FormControl<Difficulty>(defaults.difficulty, { nonNullable: true, validators: [Validators.required] }),
        numberOfQuestions: new FormControl(defaults.numberOfQuestions, {
          nonNullable: true,
          validators: [Validators.required, Validators.min(MIN_QUESTIONS), Validators.max(MAX_QUESTIONS)],
        }),
        startTime: new FormControl(defaults.startTime, { nonNullable: true, validators: [Validators.required] }),
        endTime: new FormControl(defaults.endTime, { nonNullable: true, validators: [Validators.required] }),
      },
      { validators: scheduleValidator },
    );
  }

  private parseDate(value: string | undefined): Date | null {
    if (!value) return null;
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }

  private difficultyLabel(value: Difficulty | undefined): string {
    return this.difficulties.find((d) => d.value === value)?.label ?? '';
  }

  private toSubmitError(err: HttpErrorResponse): SubmitError {
    const raw = err.error?.message;
    const detail = Array.isArray(raw) ? raw.join('. ') : typeof raw === 'string' ? raw : '';

    switch (err.status) {
      case 400:
        return {
          tone: 'warning',
          title: 'Check the quiz details',
          message: detail || 'Some of the details are not valid.',
        };
      case 403:
        return { tone: 'danger', title: 'Not allowed', message: 'Only admins can create quizzes.' };
      case 404:
        return {
          tone: 'danger',
          title: 'Category not found',
          message: 'That category no longer exists. The list was refreshed, please pick another.',
        };
      case 503:
        return {
          tone: 'warning',
          title: 'The trivia service is busy',
          message: detail || 'Please try again in a few seconds.',
        };
      default:
        return {
          tone: 'danger',
          title: 'Something went wrong',
          message: 'The quiz could not be created. This is on us, please try again.',
        };
    }
  }
}