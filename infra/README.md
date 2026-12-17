# Brand assets infrastructure

Serves the contents of `assets/` at `https://assets.bensoyka.com`, with
on-request image resizing and format conversion.

```
assets/photo/<YYYY-MM>-<name>.jpg  ->  staged  ->  S3  ->  CloudFront  ->  /photo/*  ->  transform Lambda (sharp)
assets/logo/*.svg                  ->  S3  ->  CloudFront  ->  everything else, byte-for-byte
assets/doc/cv.pdf                  ->  S3  ->  CloudFront
assets/brand.json                  ->  S3  ->  CloudFront
```

## Photo versions

Photos are stored as dated versions, named the way Lightroom exports them:
`assets/photo/2026-03-casual.jpg`. `scripts/stage_assets.sh` turns those into
the published layout in `build/site/` before the sync:

| Stored | Published |
| --- | --- |
| newest version of each name | `/photo/casual.jpg` |
| every version, newest included | `/photo/casual/2026-03.jpg`, `/photo/casual/2021-11.jpg`, … |

So undated URLs always serve the newest version, and a dated URL keeps
pointing at the same photo forever. Every transform below works on both.
Which versions exist is just which files are committed: add one to keep it,
delete it to unpublish it.

Resolving "newest" at deploy time keeps the Lambda a plain key lookup — doing
it per request would need `s3:ListBucket` and a list call on every cache miss.
The script fails (and so does `check-assets.yaml` on PRs) on a name that isn't
`<YYYY-MM>-<name>.<ext>`, or on two files for the same name and month.
Extensions are lowercased and `.jpeg` becomes `.jpg`, since S3 keys are
case-sensitive and the Lambda only looks up lowercase extensions.

Run it locally with `./scripts/stage_assets.sh` and look in `build/site/`.

## Photo credits

`assets/photo-credits.json` names who took each version:

```json
{ "2026-03-casual": "Drew Miler" }
```

It's published as `/photo-credits.json`, keyed the way photos are published
(`casual/2026-03`, plus `casual` while that's the newest version). The Lambda
embeds the credit in every image it makes, as the EXIF artist and the XMP
creator and credit line. All other metadata is still stripped. A credit for a
version that doesn't exist fails the staging script.

## Shared stylesheet

`/brand.css` is the look of my small tools: colors, dark mode, fonts, and basics like cards and
buttons. A page links to it and adds only what's its own:

```html
<link rel="stylesheet" href="https://assets.bensoyka.com/brand.css">
```

`scripts/stage_assets.sh` makes it from `assets/brand.json` and `styles/brand.css`. A page's
Content-Security-Policy has to allow `https://assets.bensoyka.com` in `style-src` and `font-src`.

## URL scheme

The **extension picks the output format**. It doesn't have to match how the
image is stored — `casual.jpg` in S3 is served as WebP at `/photo/casual.webp`.
The Lambda tries the requested extension first, then the other known ones for
the same base name.

| URL | Result |
| --- | --- |
| `/photo/casual.jpg` | Newest version, oriented and metadata stripped (except a credit), at the source's own resolution |
| `/photo/casual/2021-11.jpg?s=400` | A specific older version, 400px |
| `/photo/casual.jpg?s=400` | Fitted inside a 400×400 box, aspect preserved |
| `/photo/casual.webp?s=400` | Same image as 400px WebP |
| `/photo/casual.avif?s=600&q=50` | AVIF at quality 50 |
| `/doc/cv.pdf` | Served from S3 unchanged |
| `/logo/lockup.svg` | Served from S3 unchanged |

Supported extensions: `webp`, `avif`, `jpeg`, `jpg`, `png`. Anything else is a
`400`, as is a path with no extension.

Parameters, all optional:

- `s` — positive integer. Fits the image inside an `s`×`s` box, aspect
  preserved. Omitted means the source's own resolution. Never upscales past
  the source, so an `s` larger than the original is the same as omitting it.
- `q` — integer, 1–100. Defaults to 82. Ignored for PNG.

Anything invalid returns `400` with a message naming the offending parameter.
Only these two params are in the CloudFront cache key, so junk query strings
can't fragment the cache.

The function URL runs in `RESPONSE_STREAM` invoke mode. Buffered responses cap
at 6 MB and are base64-encoded on the way out, leaving an effective ~4 MB
ceiling that a full-size PNG exceeded. Streaming raises the ceiling to 200 MB
and sends raw bytes, so no realistic image hits a size limit.

Two things follow from streaming: the first 6 MB streams at an uncapped rate
and the remainder is bandwidth-limited, and a streamed response isn't cancelled
when the client disconnects, so the function is billed for its full duration.
Neither matters at these image sizes, but both are worth knowing before the
timeout gets raised.

## Cost

Every resource here carries a `Project = brand` tag, and `Project` is already
an active cost allocation tag on the account, so actual spend is filterable in
Cost Explorer right now with no extra setup. Cost data has up to a ~24 hour
lag, so a project's first day of spend won't show immediately.

An `aws_budgets_budget` (`budget_url` output) tracks this project specifically
via that tag, with no notification wired up — like the alarms above, it's for
glancing at, not for paging. The $5/month limit only sets the progress-bar
percentage shown in the console; a low-traffic image CDN should run to cents.

## Monitoring

A CloudWatch dashboard (`dashboard_url` output) covers transform Lambda
invocations/errors/duration and CloudFront's request volume and error rate.
Three alarms back it — transform errors, transform throttles, and a sustained
CloudFront 5xx rate — surfaced as a status widget on the dashboard rather than
paging anyone; there's no SNS topic or email wired up. The 5xx alarm is the one
that would have caught both bugs found while building this: the missing
`InvokeFunction` permission (every image request 403ing) and the
AccessDenied-not-NoSuchKey bug (missing images 502ing) — both are origin
failures CloudFront reports as 5xx regardless of cause.

## Why a Function URL rather than Lambda@Edge

Lambda@Edge would pin deploys to us-east-1 with slow replication, cap responses
at 1 MB, and disallow layers on origin-response. A Function URL has a 6 MB
limit, deploys normally, and CloudFront absorbs repeat traffic either way, so
cold starts are a one-time cost per variant rather than a per-request one.

The function URL is `AWS_IAM`-authorized and fronted by a CloudFront origin
access control, so it is not reachable directly — nobody can bypass the cache
and bill the Lambda directly.

## First-time setup

DNS is in Cloudflare, so the certificate can't validate itself. Create the cert
first, add its record, then apply the rest.

```bash
cd infra && terraform init
```

```bash
terraform apply -target=aws_acm_certificate.assets
```

That prints `acm_validation_records`. Add the record in Cloudflare as
**DNS-only (grey cloud, not proxied)**, then:

```bash
terraform apply
```

Once it completes, add the `cloudflare_cname_record` output as a second
DNS-only record pointing `assets.bensoyka.com` at the CloudFront domain.

> Both records must stay unproxied. Cloudflare's orange-cloud proxy in front of
> CloudFront breaks SNI and the certificate handshake.

Finally, set three repository variables (Settings → Secrets and variables →
Actions → Variables) from the Terraform outputs, so `sync-assets.yaml` can run:

| Variable | Output |
| --- | --- |
| `AWS_ROLE_ARN` | `github_actions_role_arn` |
| `ASSETS_BUCKET` | `assets_bucket` |
| `CLOUDFRONT_DISTRIBUTION_ID` | `cloudfront_distribution_id` |

## Deploys

Pushing to `main` with changes under `assets/` stages them, runs
`aws s3 sync --delete` on `build/site/`, and invalidates the distribution. The
sync role is assumed via GitHub OIDC and is pinned to `refs/heads/main` on
`bsoyka/bsoyka` — there are no long-lived AWS keys in the repo.

`terraform apply` rebuilds the Lambda zip whenever anything under
`lambda/transform/` changes. The build needs Node on `PATH` (`mise install`
provides it) because `sharp`'s native binaries are fetched for Lambda's arm64
Linux target rather than for the machine running Terraform.
