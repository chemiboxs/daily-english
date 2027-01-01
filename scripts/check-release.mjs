import fs from 'node:fs';
import path from 'node:path';
import { getTexts } from './voices/texts.mjs';
import { VOICES } from './voices/voices.mjs';
import { checkRelease, findOwn, root } from './withheld.mjs';

// "npm run deploy" runs this right before it publishes dist. Not in withheld.mjs: vite.config.ts loads that one, also from here
try {
  const withheld = await findOwn();
  checkRelease(path.join(root, 'dist'), withheld);
  console.log('Nothing withheld is in dist');
  // Only a warning: a device voice reads them
  const texts = (await getTexts()).filter(({ name }) => !withheld.names.has(name));
  const missing = texts.filter(({ name }) => Object.keys(VOICES).some(voice => !fs.existsSync(path.join(root, 'dist/voices', voice, `${name}.m4a`))));
  if (missing.length > 0) console.warn(`Warning: ${missing.length} texts have no recording yet. See them: npm run voices -- --check --show`);
  process.exit(0);
} catch (error) {
  console.error(String(error));
  process.exit(1);
}
