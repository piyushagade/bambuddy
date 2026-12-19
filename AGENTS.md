# Repository Agent Guidelines

## Semantic Versioning on Commit & Push

Every time changes are committed and pushed to `origin`, **bump the semantic version before creating the commit** (unless the version was already bumped for this unreleased change):

1. Update `APP_VERSION` in `backend/app/core/config.py` (single source of truth for the app UI and API).
2. Update `version` in `pyproject.toml` to match.
3. Choose the SemVer increment based on the change scope:
   - **Patch (`x.y.Z+1`)**: bug fixes, UI/copy tweaks, test updates, chores, or docs.
   - **Minor (`x.Y+1.0`)**: new backwards-compatible features or substantial enhancements.
   - **Major (`X+1.0.0`)**: breaking changes or major architectural milestones.
4. Include `backend/app/core/config.py` and `pyproject.toml` in the commit before pushing.
