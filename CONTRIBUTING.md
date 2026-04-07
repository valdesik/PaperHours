# Contributing to PaperHours

Thank you for your interest in contributing to PaperHours! This document provides guidelines and instructions for contributing.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) >= 18
- [Rust](https://rustup.rs) >= 1.70
- macOS, Windows, or Linux

### Setup

```bash
# Clone the repository
git clone https://github.com/your-username/paper-hours.git
cd paper-hours

# Install dependencies
npm install

# Run in development mode
npm run tauri dev
```

## Development Workflow

### Branch Naming

- `feature/description` -- new features
- `fix/description` -- bug fixes
- `refactor/description` -- code improvements
- `docs/description` -- documentation changes

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add weekly agenda to dashboard
fix: correct PDF page number alignment
refactor: extract timer logic into useTimer hook
docs: update README with new shortcuts
```

### Code Style

- **TypeScript** -- strict mode, no `any` where avoidable
- **React** -- functional components with hooks
- **CSS** -- BEM-like class naming, CSS custom properties for theming
- **Imports** -- group by: react, third-party, local services, local components

### Project Structure

```
src/
  locales/          # JSON translation files
  services/         # Business logic, database, API clients
  hooks/            # React hooks
  components/       # React components
    sidebar/        # Sidebar panels
    detail/         # Timesheet editor sub-components
  styles/           # CSS
  types/            # TypeScript interfaces
src-tauri/          # Rust backend
```

## Adding a New Feature

1. **Database changes** -- add table/migration in `services/database.ts`
2. **Service layer** -- add business logic in `services/`
3. **Component** -- create in `components/`
4. **Wire up** -- connect in `App.tsx` or parent component
5. **i18n** -- add keys to `locales/en.json` and `locales/no.json`
6. **CSS** -- add styles in `styles/app.css` with section comment
7. **Test** -- add tests in `test/`

## Adding a New Language

1. Copy `src/locales/en.json` to `src/locales/xx.json`
2. Translate all values
3. Add import in `src/services/strings.ts`:
   ```ts
   import xx from "../locales/xx.json";
   const locales = { en, no, xx };
   ```
4. Add language option to `src/types/models.ts` `AppLanguage` type
5. Add language option to Settings UI

## Running Tests

```bash
npm test
```

## Building for Production

```bash
npm run tauri build
```

Output will be in `src-tauri/target/release/bundle/`.

## Reporting Issues

- Use [GitHub Issues](https://github.com/your-username/paper-hours/issues)
- Include: OS version, PaperHours version, steps to reproduce, expected vs actual behavior
- Screenshots are helpful

## Code of Conduct

Be kind, respectful, and constructive. We're all here to build something great.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
