/** Command-line parsing for run.ts. Pure, so it can be unit-tested. */

export const LOAD_STEPS = ['load:categories', 'load:assets', 'load:pages', 'load:content', 'load:layout'] as const;

/** Every runnable step, in pipeline order. Steps always run in this order, whatever order they are typed in. */
export const STEPS = ['extract', 'transform', 'download', ...LOAD_STEPS, 'verify'] as const;
export type Step = (typeof STEPS)[number];

const ALIASES: Record<string, readonly Step[]> = {
  load: LOAD_STEPS,
  all: ['extract', 'transform', 'download', ...LOAD_STEPS],
};

export interface Options {
  steps: Step[];
  env: string;
  only?: string[];
  limit?: number;
  dryRun: boolean;
  force: boolean;
  refresh: boolean;
  targetUrl?: string;
  help: boolean;
}

export const USAGE = `Usage: npm run blog-migration -- <step...> [options]

Steps (run in pipeline order, whatever order they are given in):
  extract           Fetch the live listing and post pages into data/raw (cached)
  transform         Build data/posts/*.json and data/report.md from data/raw
  download          Download the posts' images and files into data/assets (cached)
  load              All load steps below, in order
    load:categories   Blog Category items
    load:assets       Upload the downloaded images and files to the Media Library
    load:pages        Blog Post page items and their fields
    load:content      Data folder, Rich Text and FAQ datasources
    load:layout       Article renderings (__Final Renderings), copied from the reference post
  verify            Check the published posts on the new site
  all               extract, transform, download, load

Options:
  --env <name>        Environment; reads scripts/blog-migration/.env.<name> (default: qa)
  --only <slugs>      Comma-separated post slugs to process
  --limit <n>         Process only the first n posts (newest first)
  --dry-run           Load: print what would be created or updated, write nothing
  --force             Load: overwrite fields changed in Sitecore since the last run
  --refresh           Extract, download: fetch again instead of using the cache
  --target-url <url>  Verify: base URL of the new site (default: TARGET_BASE_URL from the env file)
  --help              Show this help`;

export function parseArgs(argv: string[]): Options {
  const options: Options = { steps: [], env: 'qa', dryRun: false, force: false, refresh: false, help: false };
  const requested = new Set<Step>();

  const value = (i: number, flag: string): string => {
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) throw new Error(`${flag} needs a value`);
    return next;
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case '--env':
        options.env = value(i++, arg);
        break;
      case '--only':
        options.only = value(i++, arg)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        break;
      case '--limit': {
        const n = Number(value(i++, arg));
        if (!Number.isInteger(n) || n < 1) throw new Error('--limit must be a positive integer');
        options.limit = n;
        break;
      }
      case '--target-url':
        options.targetUrl = value(i++, arg).replace(/\/+$/, '');
        break;
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--force':
        options.force = true;
        break;
      case '--refresh':
        options.refresh = true;
        break;
      case '--help':
      case '-h':
        options.help = true;
        break;
      default: {
        if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
        const expanded = ALIASES[arg] ?? ((STEPS as readonly string[]).includes(arg) ? [arg as Step] : null);
        if (!expanded) throw new Error(`Unknown step: ${arg}`);
        expanded.forEach((s) => requested.add(s));
      }
    }
  }

  if (!/^[a-z0-9-]+$/i.test(options.env)) throw new Error('--env may only contain letters, digits and dashes');
  options.steps = STEPS.filter((s) => requested.has(s));
  return options;
}

/** Applies --only and --limit to a list of slugs that is already in the wanted order */
export function selectSlugs(slugs: string[], options: Pick<Options, 'only' | 'limit'>): string[] {
  let selected = slugs;
  if (options.only) {
    const unknown = options.only.filter((s) => !slugs.includes(s));
    if (unknown.length) throw new Error(`Unknown slug(s) in --only: ${unknown.join(', ')}`);
    selected = slugs.filter((s) => options.only!.includes(s));
  }
  return options.limit ? selected.slice(0, options.limit) : selected;
}
