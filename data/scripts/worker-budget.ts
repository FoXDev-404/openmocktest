import { stripVTControlCharacters } from 'node:util';
import { ROUTES } from '../../src/config/routes';

// https://developers.cloudflare.com/workers/platform/limits/
const MiB = 1024 * 1024;
export const workerLimits = { files: 20_000, fileBytes: 25 * MiB, workerBytes: 64 * MiB };

export function checkBudget(files: number, largest: number, dryRun: string) {
  if (!Number.isSafeInteger(files) || files <= 0 || files > workerLimits.files) {
    throw new Error('Static asset count outside Workers Free limits');
  }
  if (!Number.isSafeInteger(largest) || largest <= 0 || largest > workerLimits.fileBytes) {
    throw new Error('Static asset size outside Workers Free limits');
  }
  // Wrangler reports the uncompressed upload first and gzip separately.
  const report = stripVTControlCharacters(dryRun);
  const size = /Total Upload:\s*([\d.]+)\s*(KiB|MiB|B)\b/.exec(report);
  if (!size) throw new Error('Wrangler upload size missing');
  const bytes = Number(size[1]) * (size[2] === 'MiB' ? MiB : size[2] === 'KiB' ? 1024 : 1);
  if (!Number.isFinite(bytes) || bytes <= 0 || bytes > workerLimits.workerBytes) {
    throw new Error('Worker size outside Workers Free limits');
  }
  return { files, largest, upload: size[0] };
}

export function checkCatalog(paths: string[]) {
  const pages = new Set(paths.map(path => path.replace(/\/$/, '')));
  return [ROUTES.rrbNtpcGraduatePyq, ROUTES.rrbNtpcUndergraduatePyq, ROUTES.sscCglPyq, ROUTES.sscGdPyq]
    .map(prefix => {
      const details = [...pages].filter(path => path.startsWith(prefix) && !path.slice(prefix.length).includes('/'));
      if (!details.length || details.some(path => !pages.has(path + '/attempt'))) {
        throw new Error('Incomplete prerendered PYQ catalog for ' + prefix);
      }
      return { prefix, shifts: details.length };
    });
}
