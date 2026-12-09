<div align="center">

# QuickTri UI

**The frontend powering QuickTri — a scheduled-quiz platform where admins set the quiz and students show up on time.**

[![Angular](https://img.shields.io/badge/Angular-v19-DD0031?style=flat-square&logo=angular&logoColor=white)](https://angular.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Standalone](https://img.shields.io/badge/Architecture-Standalone-DD0031?style=flat-square&logo=angular&logoColor=white)](https://angular.dev/guide/components/importing)

</div>

---

## The Problem

Running a timed quiz for a group takes more work than it should. Someone writes the questions, someone picks a time, someone has to tell everyone, and someone has to remind them again when it is about to start.

QuickTri takes that off your hands. An admin picks a category, a difficulty and a time window. The questions are fetched automatically, and every verified student gets an email. This repository is the interface for all of it.

---

## What is QuickTri?

QuickTri is a **scheduled-quiz platform**. Admins create quizzes that open and close at set times, with questions pulled from [Open Trivia DB](https://opentdb.com). Students sign up, verify their email, and see the quizzes set for them in their own dashboard.

This repository is the **Angular frontend**. It communicates exclusively with the [QuickTri API](https://github.com/decodb/quicktri-api) via REST.

---

## Who is this for?

If you're a **hiring manager, recruiter, or product person** reading this: QuickTri UI is a full-stack project's frontend, built around real flows, with two role-based areas (admin and student), guarded routes, and a design system of shared tokens. It is not a tutorial clone.

If you're a **developer**: the technical details follow below. The stack, the structure and the conventions are all there.

---

## What can people do on QuickTri?

- 🔐 **Create an account** — sign up, verify the email address, and sign in. Forgotten passwords are handled with a reset flow
- 🗓️ **Schedule quizzes** *(admin)* — choose a category, difficulty, number of questions and a start and end time
- 🔎 **Manage quizzes** *(admin)* — search, filter, sort and paginate every quiz, and open a quiz to review its questions and correct answers
- 👥 **See the user base** *(admin)* — a searchable, filterable list of users
- 🎓 **Follow the quizzes set for them** *(student)* — a dashboard showing what is live now, what is coming up, and what has finished
- 🏅 **See their own results** *(student)* — score and rank on finished quizzes

Everything needed to run a quiz on a schedule, without the spreadsheets.

---

## Why this stack?

| Layer | Choice | Why |
|---|---|---|
| Framework | **Angular 19** | Opinionated structure that scales. Guards, interceptors and DI keep the codebase organised as it grows. |
| Language | **TypeScript** | End-to-end type safety. API response shapes are typed in each feature's service. |
| Components | **Standalone** | No `NgModule` boilerplate. Every component declares its own dependencies and is lazy-loaded. |
| Reactivity | **Signals** | Local UI state (loading, results, filters) lives in signals, with RxJS only where streams matter, such as debounced search and request cancellation. |
| Forms | **Reactive Forms** | Filters and the create-quiz form are typed form controls. |
| Routing | **Angular Router** | Each feature owns its routes file, and pages load on demand. |
| HTTP | **`HttpClient`** | With an interceptor that sends cookies to the API and handles expired sessions. |
| Auth | **HTTP-only cookies** | The API sets the tokens. The browser sends them, and the app never reads them. |
| Styling | **SCSS** | Shared design tokens (colours, mixins, keyframes) in `src/styles`. |
| Icons | **Ionicons** | Loaded from a CDN in `index.html`. |

---

## Features

### 🔐 Authentication & Onboarding
Sign-up, email verification, sign-in, forgot password and reset password. After sign-in, admins land on `/admin/quizzes` and students on `/quizzes`, unless they were sent to sign-in from another page, in which case they return there.

### 🛡️ Roles & Guards
Two roles, `ADMIN` and `STUDENT`, each with its own area and layout. `authGuard` requires a signed-in user. `adminGuard` and `studentGuard` check the role and send people to the area they belong in, before the page loads.

### 🗓️ Create Quiz *(admin)*
A form for the title, description, category, difficulty, question count and a start and end time. The API fetches the questions and queues the announcement and reminder emails.

### 📋 Quizzes *(admin)*
Count cards that double as quick filters (all, upcoming, live, completed), plus search, category, difficulty and sort filters, with pagination. A quiz's phase is worked out from its times, so a quiz flips from Upcoming to Live on screen without a reload.

### 🔍 Quiz Detail *(admin)*
Every question and its options, with a Show answers toggle that reveals the correct ones. Not-found and error states have their own screens.

### 👥 Users *(admin)*
A searchable, filterable, paginated list of users.

### 🎓 Student Dashboard *(student)*
The quizzes set for the student, with count cards as quick filters, search, difficulty and sort, and pagination. Finished quizzes show the student's own score and rank.

### ⏳ Not built yet
Taking a quiz, leaderboards, a category manager and the admin dashboard overview. The pages for the last three exist as placeholders.

---

## Project Structure

`src/app` is split into three buckets based on the *type* of code:

```
src/
├── environments/              # API URL per environment
├── styles/                    # Design tokens: variables, mixins, keyframes
└── app/
    ├── core/                  # App-wide infrastructure
    ├── features/              # User areas, one folder per area
    └── shared/                # Reusable, domain-agnostic code
```

### `core/` — App-wide infrastructure

```
core/
├── auth/
│   ├── auth.service.ts        # Session state (signal), login, logout, restore on startup
│   ├── auth.guard.ts
│   ├── auth.model.ts
│   ├── auth.routes.ts
│   ├── interceptors/
│   │   └── auth.interceptor.ts  # Sends cookies to the API, handles 401s
│   └── pages/
│       ├── sign-in/
│       ├── sign-up/
│       ├── verify-email/
│       ├── forgot-password/
│       └── reset-password/
└── layout/                    # Public side of the site
    ├── public.routes.ts
    └── pages/
        └── home/
```

### `features/` — User areas

Each area owns its layout, guard, routes, pages and API services. Both are lazy-loaded, so a student never downloads admin code.

```
features/
├── admin/
│   ├── admin.guard.ts
│   ├── admin.routes.ts
│   ├── layout/                # Sidebar shell with a mobile drawer
│   ├── services/
│   │   ├── quiz.service.ts
│   │   ├── category.service.ts
│   │   └── user.service.ts
│   ├── dashboard/             # Placeholder
│   ├── quizzes/
│   ├── create-quiz/
│   ├── quiz-detail/
│   ├── categories/            # Placeholder
│   ├── leaderboards/          # Placeholder
│   └── users/
└── student/
    ├── student.guard.ts
    ├── student.routes.ts
    ├── layout/
    ├── services/
    │   └── student-quiz.service.ts
    └── dashboard/
```

### `shared/` — Reusable, domain-agnostic code

```
shared/
└── models/
    └── pagination.model.ts    # Mirrors the API's { items, meta } shape
```

### The dependency rule

`features` may use `core` and `shared`. `core` and `shared` never import from `features`, and admin and student never import from each other. The student service defines its own types instead of reaching into `admin/services`, so each area stays independent.

---

## Getting Started

### Prerequisites

- Node.js 20+
- The [QuickTri API](https://github.com/decodb/quicktri-api) running on port 3000

### 1. Clone the repo

```bash
git clone https://github.com/decodb/quicktri-ui.git
cd quicktri-ui
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

Update `src/environments/environment.ts` with your API base URL:

```ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000',
};
```

For production, set `apiUrl` in `src/environments/environment.prod.ts`.

### 4. Start the development server

```bash
npm start
```

The application will be available at `http://localhost:4200`.

The API only allows requests from `http://localhost:4200`, so run the dev server on that port, or change the CORS origin in the API's `main.ts`.

### 5. Try it out

1. Sign up, then open the verification link from the email.
2. To use the admin area, change your user's `role` to `ADMIN` in the database. See the API README.
3. As an admin, create a quiz. Then sign in as a verified student to see it in the student dashboard.

---

## Scripts

```bash
npm start           # Start development server with hot reload
npm run build       # Compile for production
npm run watch       # Development build that rebuilds on change
npm test            # Run unit tests via Karma
ng generate         # Scaffold components, services, guards, etc.
```

---

## Naming Conventions

QuickTri uses the classic Angular suffix style, one file type per suffix:

- **Components** — `quiz-detail.component.ts`, with matching `.html` and `.scss`
- **Services** — `student-quiz.service.ts`
- **Guards** — `admin.guard.ts`
- **Interceptors** — `auth.interceptor.ts`
- **Routes** — `student.routes.ts`
- **Models** — `pagination.model.ts`
- **Commits** — `feat(scope): short description`

New pages should copy an existing one: the same signal-based loading, empty and error states, and the same tokens from `src/styles`.

---

## Security

- **Tokens are never exposed to the app.** The API sets them as HTTP-only cookies, so no script can read them. Only the user's profile (id, name, email, role) is cached in local storage.
- **Cookies only go to the API.** The interceptor adds credentials to requests aimed at the API's own URL, never to third-party hosts.
- **Expired sessions are handled in one place.** A 401 from a protected request clears the local session and sends the user to sign-in, with the page they were on remembered. Expected 401s, such as a wrong password, don't trigger that redirect.
- **Route guards** enforce authentication and role-based access before a page loads.
- **Return URLs are checked.** After sign-in, only paths inside the app are accepted, so a crafted `?returnUrl=` can't redirect people off-site.
- **Correct answers stay on the server for students.** The student quiz endpoints never return questions or answers.

---

## Related

- **API** — [quicktri-api](https://github.com/decodb/quicktri-api) — NestJS + Prisma + PostgreSQL + Redis (BullMQ) backend

---

## Status

This project is a work in progress. Features are being built out incrementally against the live API.
