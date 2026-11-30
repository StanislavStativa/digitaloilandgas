/**
 * Blog migration CLI. Run `npm run blog-migration -- --help` for usage.
 * Each step reads the previous step's output from data/, so any step can be run on its own.
 */
import { LOAD_STEPS, USAGE, parseArgs, type Options, type Step } from './lib/args';
import { log } from './lib/log';

async function runStep(step: Step, options: Options): Promise<void> {
  if (step === 'extract') return (await import('./extract')).runExtract(options);
  if (step === 'transform') return (await import('./transform')).runTransform(options);
  if (step === 'download') return (await import('./download')).runDownload(options);
  if (step === 'verify') return (await import('./verify')).runVerify(options);
  throw new Error(`No runner for ${step}`);
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.help || !options.steps.length) {
    log.info(USAGE);
    if (!options.help) process.exitCode = 1;
    return;
  }

  const loadSteps = options.steps.filter((s): s is (typeof LOAD_STEPS)[number] => (LOAD_STEPS as readonly string[]).includes(s));
  const started = Date.now();
  for (const step of options.steps.filter((s) => s === 'extract' || s === 'transform' || s === 'download')) {
    await runStep(step, options);
  }
  // Load steps share one Sitecore session (token, reference post, state file)
  if (loadSteps.length) await (await import('./load')).runLoad(loadSteps, options);
  if (options.steps.includes('verify')) await runStep('verify', options);
  log.info(`\nDone in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

main().catch((error: unknown) => {
  log.error(error instanceof Error ? error.message : String(error));
  if (process.env.DEBUG && error instanceof Error) console.error(error.stack);
  process.exitCode = 1;
});
