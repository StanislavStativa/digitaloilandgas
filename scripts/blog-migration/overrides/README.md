# Overrides

Manual corrections, one file per post: `{slug}.json`. They are applied to the source data before the transform step, so every rerun keeps them. Never edit the generated files in `data/posts/` by hand.

```json
{
  "article": { "category": "Technology", "summary": "Shorter summary for the card." },
  "bodyHtml": "<h2>…</h2><p>…</p>",
  "skip": false
}
```

- `article`: replaces fields of the listing data (`title`, `summary`, `date`, `category`, `author`, `seo`, `keywords`, `faq`, …).
- `bodyHtml`: replaces the post body (the inner HTML of `.article-content` on the live page). It goes through the same clean-up.
- `skip`: leaves the post out of the migration.
