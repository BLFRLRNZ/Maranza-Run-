// node tools/vetrina/build.mjs  ->  tools/vetrina/vetrina.html
import { build } from 'esbuild';
import fs from 'fs';
const r = await build({ entryPoints: ['tools/vetrina/view.js'], bundle: true, format: 'iife', write: false, target: ['es2020'], logLevel: 'warning' });
fs.writeFileSync('tools/vetrina/vetrina.html', '<!doctype html><meta charset="utf-8"><body><script>' + r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') + '</script></body>');
console.log('vetrina.html', (fs.statSync('tools/vetrina/vetrina.html').size / 1024).toFixed(0), 'KB');
