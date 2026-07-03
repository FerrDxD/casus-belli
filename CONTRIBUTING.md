# Contributing to Casus Belli ⚔️

Thank you for your interest in contributing to **Casus Belli**! We welcome developers, designers, AI engineers, and strategy gaming enthusiasts to join our mission in building the premier AI-adjudicated argument warfare game.

This document outlines the architectural guidelines, development workflows, and submission standards for contributing to the repository.

---

## 🛠️ Development Setup & Environment

To set up your local workspace for development:

1. **Fork and Clone**:
   Fork the repository to your personal GitHub account, then clone your fork locally:
   ```bash
   git clone https://github.com/FerrDxD/casus-belli.git
   cd casus-belli
   ```

2. **Install Dependencies**:
   Our repository is structured as a modular TypeScript workspace. Install dependencies separately for backend and frontend:
   ```bash
   # Backend dependencies
   cd backend && npm install

   # Frontend dependencies
   cd ../frontend && npm install
   ```

3. **Configure Environment Variables**:
   Copy the example environment file in `backend/` and provide your development database and AI keys:
   ```bash
   cd ../backend
   cp .env.example .env
   ```
   *Note: Never commit `.env` files or secret keys to version control.*

4. **Run Development Servers**:
   Start both the Hono backend API server and Svelte 5 frontend client in separate terminal sessions:
   ```bash
   # Terminal 1: Backend (http://localhost:3001)
   cd backend && npm run dev

   # Terminal 2: Frontend (http://localhost:5173)
   cd frontend && npm run dev
   ```

---

## 🌿 Branching Strategy & Workflow

We utilize a structured Git branching model to maintain production stability:

* `main`: The stable production branch. Direct commits are strictly prohibited.
* `develop`: The primary integration branch for active development.
* **Feature Branches**: Branch off from `develop` using the naming convention `feat/short-description` (e.g., `feat/speech-to-text-ui`, `feat/multiplayer-websocket`).
* **Bugfix Branches**: Branch off from `develop` using `fix/short-description` (e.g., `fix/gemini-timeout-error`).
* **Documentation Branches**: Branch off from `develop` using `docs/short-description`.

---

## 💬 Conventional Commits Specification

All commit messages must adhere strictly to the [Conventional Commits](https://www.conventionalcommits.org/) standard. This ensures automated changelog generation and clean Git history.

### Format:
```
<type>(<scope>): <short summary in imperative mood>

[optional body providing detailed context and rationale]

[optional footer referencing issue numbers or breaking changes]
```

### Allowed Types:
* `feat`: A new feature or gameplay mechanic.
* `fix`: A bug fix or error resolution.
* `docs`: Documentation updates (README, API docs, comments).
* `style`: Code formatting, missing semicolons, CSS tweaks (no logic changes).
* `refactor`: Code restructuring without modifying external behavior.
* `perf`: Performance optimizations (bundle size reduction, database indexing).
* `test`: Adding or modifying automated test suites.
* `chore`: Maintenance tasks, dependency bumps, configuration updates.

### Examples:
```
feat(frontend): implement Web Speech API microphone recording button
fix(api): resolve Drizzle ORM connection pool exhaustion under load
style(ui): adjust royal medieval color palette tokens in app.css
```

---

## 🧪 Code Quality & Testing Standards

Before submitting a Pull Request, ensure your code complies with our rigorous quality checks:

1. **TypeScript Strictness**:
   Both frontend and backend operate under strict TypeScript rules. Ensure zero compilation errors:
   ```bash
   cd frontend && npm run build
   cd ../backend && npm run build
   ```
2. **Svelte 5 Runes**:
   When writing Svelte components, adhere to Svelte 5 modern syntax (`$state`, `$derived`, `$effect`, `$props`, `$bindable`). Do not introduce legacy Svelte 3/4 `export let` or Svelte store boilerplate unless necessary.
3. **No Console Spam**:
   Remove debugging `console.log()` statements before committing. Use structured logging or error boundaries where applicable.
4. **CSS Design Tokens**:
   All UI components must utilize pre-defined CSS variables from `app.css` (`--gold-bright`, `--parchment`, `--radius-md`, etc.) to maintain visual harmony and medieval RPG aesthetics.

---

## 📥 Pull Request Submission Process

1. **Push your branch** to your forked repository.
2. Open a **Pull Request (PR)** against the upstream `develop` branch.
3. Provide a clear, structured PR description:
   * **Summary of Changes**: What feature or bug does this PR address?
   * **Technical Implementation**: Highlight non-obvious design decisions or architectural modifications.
   * **Verification Steps**: Explain how reviewers can manually test and verify your changes.
   * **Screenshots/Recordings**: For UI/UX modifications, attach visual proof of the updated interface.
4. Link any related GitHub Issues using closing keywords (e.g., `Closes #42`, `Fixes #15`).
5. Ensure all automated CI/CD checks pass cleanly.

---

## 📜 Licensing Notice

By contributing code, documentation, or assets to Casus Belli, you agree that your contributions will be licensed under the official [MIT License](./LICENSE) of the project.

Thank you for helping us forge the future of AI-driven intellectual gaming! ⚔️
