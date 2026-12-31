import fs from 'node:fs';
import path from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { createMeasurer } from '../../src/core/font.js';

export const root = path.resolve(import.meta.dirname, '../..');
export const fontBytes = fs.readFileSync(path.join(root, 'assets/fonts/LiberationSans-Regular.ttf'));
export const m = createMeasurer(fontkit.create(fontBytes));
export const template = (name) => fs.readFileSync(path.join(root, `assets/modelos/${name}.pdf`));
