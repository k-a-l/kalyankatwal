# kalyankatwal

Source for **[kalyankatwal.com.np](https://kalyankatwal.com.np)** — portfolio of Kalyan Katwal.

- `htdocs/` — the website (HTML, CSS, JS, Three.js, GSAP). See [`htdocs/README.md`](htdocs/README.md) for editing content and running locally.
- `.github/workflows/deploy.yml` — CI/CD: every push to `main` that touches `htdocs/` is validated and uploaded to InfinityFree over FTP (`/kalyankatwal.com.np/htdocs/`). You can also run it manually from the **Actions** tab.

## One-time setup

Repo → **Settings → Secrets and variables → Actions → New repository secret**

| Name | Value |
| --- | --- |
| `FTP_PASSWORD` | FTP password from InfinityFree → Accounts → if0_36586694 → FTP Details |

## Local preview

```bash
cd htdocs && python3 -m http.server 8080
```
