# aisi-feed

The [UK AI Security Institute blog](https://www.aisi.gov.uk/blog) has no RSS feed. This service makes one.

Loads the blog every 3 hours and holds the posts in memory and exposes them as an RSS 2.0 feed at `/aisi.xml`.
The feed returns the last 100 posts only and a link to read the articles themselves on official site.

![img.png](cover.png)


## Run

```sh
docker run -d -p 8081:8081 ghcr.io/neztore/aisi-feed:latest
curl localhost:8081/aisi.xml
```

Or from source, with Node 24 or later:

```sh
npm ci
npm start
```

| Env var | Default | |
|---|---|---|
| `PORT` | `8081` | |
| `BIND` | `0.0.0.0` | |
| `SCRAPE_INTERVAL_SECONDS` | `10800` (3 h) | |
| `BLOG_URL` | `https://www.aisi.gov.uk/blog` | |

Endpoints:
- `GET /aisi.xml` returns the feed. It returns `503` until the first scrape succeeds.
- `GET /healthz` returns `ok`.

Logs are JSON lines: scrape results go to stdout and errors to stderr.

## Kubernetes

[`deploy/kubernetes/glance-with-aisi-feed.yaml`](deploy/kubernetes/glance-with-aisi-feed.yaml)
is an example of running the feed as a sidecar in the Glance RSS reader pod. Glance then reads it at
`http://localhost:8081/aisi.xml`.

## Development

```sh
npm test           # offline, against tests/fixtures/blog.html
npm run test:live  # scrapes the real site
```

If the site's markup changes, refresh the fixture:

```sh
curl -sS https://www.aisi.gov.uk/blog -o tests/fixtures/blog.html
```

## Releases

Every push to `main` runs the tests. If they pass,
[semver-action](https://github.com/ietf-tools/semver-action) works out the next version from
the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag:

| Commit | Bump |
|---|---|
| `BREAKING CHANGE:` footer | major |
| `feat:` | minor |
| `fix:`, `perf:`, `refactor:`, `test:` | patch |
| anything else (`chore:`, `docs:`, `ci:`…) | no release |
