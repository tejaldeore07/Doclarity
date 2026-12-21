import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extractPdfText } from '../services/pdfText.js';

const samplePath = fileURLToPath(new URL('../../sample/Agreement-Purchase-MBRS-project.pdf', import.meta.url));

test('extracts text from the sample PDF when the fixture is available', {
  skip: !fs.existsSync(samplePath) ? 'sample PDF fixture is not included in this project archive' : false
}, async () => {
  const text = await extractPdfText(fs.readFileSync(samplePath));
  assert.ok(text.length > 0, 'sample PDF should produce extracted text');
});
