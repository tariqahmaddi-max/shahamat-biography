# Shahamat Biography

The repository includes an automatic ZIP importer and GitHub Pages deployment workflow.

## Import the project

1. Open the repository on GitHub.
2. Choose **Add file → Upload files**.
3. Upload the project archive with the exact name **source.zip** (rename the ZIP before uploading if needed).
4. Commit the upload to the **main** branch.

GitHub Actions will extract the archive into the repository, remove the ZIP, and commit the project files. A second workflow then installs dependencies, builds the Vite app, and deploys the static site to GitHub Pages.

## Important limitation

GitHub Pages hosts static files only. The included `worker/` backend and its D1/KV bindings do not run on GitHub Pages. The frontend may use its browser-local fallback, but shared server-side data, persistent cross-device edits, and server-backed admin features require a separately hosted backend. Do not deploy the Worker with its sample/default admin password unchanged.
