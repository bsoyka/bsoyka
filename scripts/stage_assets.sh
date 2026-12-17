#!/usr/bin/env bash
# Stage assets/ into build/site/ in the layout published at assets.bensoyka.com.
#
# Everything outside assets/photo/ is copied verbatim. Photos are stored as
# dated versions, assets/photo/<YYYY-MM>-<name>.<ext>, and fan out to:
#
#   photo/<name>/<YYYY-MM>.<ext>   every version, including the newest
#   photo/<name>.<ext>             the newest version only
#
# so existing undated URLs keep serving the latest photo while older versions
# stay addressable. Resolving "latest" here rather than in the transform Lambda
# keeps the Lambda a plain key lookup with no s3:ListBucket.
#
# Photographers are credited in assets/photo-credits.json by version, like
# {"2026-03-casual": "Drew Miler"}. The published photo-credits.json uses the
# photo paths above without extensions ("casual/2026-03" and "casual"), so the
# credit for an undated URL always goes with the photo it serves. It's outside
# photo/ because CloudFront sends everything in there to the transform Lambda.
#
# Written for bash 3.2 (no associative arrays) so it also runs on stock macOS.
set -euo pipefail

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
src_dir="$root_dir/assets"
out_dir="$root_dir/build/site"

rm -rf "$out_dir"
mkdir -p "$out_dir"

cp -Rp "$src_dir/." "$out_dir/"
rm -rf "$out_dir/photo"
mkdir -p "$out_dir/photo"

# Extensions the transform Lambda can read a source from.
name_re='^([0-9]{4}-(0[1-9]|1[0-2]))-([a-z0-9]+(-[a-z0-9]+)*)\.(jpg|jpeg|png|webp|avif)$'

credits_file="$src_dir/photo-credits.json"
credits='{}'

# Publishes the credit for a version, if it has one, under another key.
add_credit() {
    credits="$(jq --arg version "$1" --arg key "$2" --slurpfile source "$credits_file" \
        'if $source[0][$version] then .[$key] = $source[0][$version] else . end' <<<"$credits")"
}

versions=""
status=0

# Newest first, so the first version seen for each name is the one that
# becomes photo/<name>.<ext>. YYYY-MM prefixes sort chronologically as text.
while IFS= read -r filename; do
    # The extension is lowercased because S3 keys are case-sensitive and the
    # Lambda only ever looks up lowercase extensions -- a .JPG would 404.
    lower="$(printf '%s' "$filename" | tr '[:upper:]' '[:lower:]')"

    if [[ ! "$lower" =~ $name_re ]]; then
        echo "error: assets/photo/$filename doesn't match <YYYY-MM>-<name>.<ext>" >&2
        status=1
        continue
    fi

    date="${BASH_REMATCH[1]}"
    name="${BASH_REMATCH[3]}"
    ext="${BASH_REMATCH[5]}"
    [[ "$ext" == "jpeg" ]] && ext="jpg"

    if compgen -G "$out_dir/photo/$name/$date.*" >/dev/null; then
        echo "error: more than one $date version of '$name' in assets/photo/" >&2
        status=1
        continue
    fi

    mkdir -p "$out_dir/photo/$name"
    cp -p "$src_dir/photo/$filename" "$out_dir/photo/$name/$date.$ext"
    versions="$versions$date-$name"$'\n'
    add_credit "$date-$name" "$name/$date"

    if ! compgen -G "$out_dir/photo/$name.*" >/dev/null; then
        cp -p "$src_dir/photo/$filename" "$out_dir/photo/$name.$ext"
        add_credit "$date-$name" "$name"
        echo "photo/$name.$ext <- $filename"
    fi
done < <(find "$src_dir/photo" -mindepth 1 -maxdepth 1 -type f ! -name '.*' -exec basename {} \; | sort -r)

if find "$src_dir/photo" -mindepth 1 -maxdepth 1 -type d | grep -q .; then
    echo "error: assets/photo/ must be flat; versions are named, not nested" >&2
    status=1
fi

# A misspelled version would otherwise leave its photo without a credit.
while IFS= read -r version; do
    if ! grep -qxF -- "$version" <<<"$versions"; then
        echo "error: assets/photo-credits.json credits '$version', which isn't in assets/photo/" >&2
        status=1
    fi
done < <(jq -r 'keys[]' "$credits_file")

printf '%s\n' "$credits" >"$out_dir/photo-credits.json"

# brand.css is styles/brand.css with the colors and fonts from brand.json on top.
{
    jq --raw-output --from-file "$root_dir/scripts/brand_css.jq" "$src_dir/brand.json"
    cat "$root_dir/styles/brand.css"
} >"$out_dir/brand.css"

exit "$status"
