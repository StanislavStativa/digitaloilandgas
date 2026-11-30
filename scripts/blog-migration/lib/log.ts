export const log = {
  step: (name: string) => console.log(`\n=== ${name} ===`),
  info: (message: string) => console.log(message),
  ok: (message: string) => console.log(`  ✓ ${message}`),
  change: (message: string) => console.log(`  + ${message}`),
  skip: (message: string) => console.log(`  - ${message}`),
  warn: (message: string) => console.warn(`  ! ${message}`),
  error: (message: string) => console.error(`  ✗ ${message}`),
};
