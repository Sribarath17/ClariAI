import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import JSZip from 'jszip';
import { resolveBackendConfig, isLocalDevBackendUrl } from './extension-config.js';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/** Renders a real RGBA PNG of the ClariAI violet emblem at the given size. */
function renderClariAiPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const cornerR = size * 0.22;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const dx = Math.abs(x - cx);
      const dy = Math.abs(y - cy);
      const inner = half - cornerR;
      const outsideCorner =
        dx > inner && dy > inner && Math.hypot(dx - inner, dy - inner) > cornerR;

      if (outsideCorner) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }

      // Diagonal violet gradient (#9333EA -> #7C3AED -> #6D28D9)
      const t = (x + y) / (2 * size);
      let r = Math.round(147 + (109 - 147) * t);
      let g = Math.round(51 + (40 - 51) * t);
      let b = Math.round(234 + (217 - 234) * t);

      // Inner white 'C' ring + lavender center dot
      const nx = (x - cx) / (size * 0.5);
      const ny = (y - cy) / (size * 0.5);
      const dist = Math.hypot(nx, ny);
      const inRing = dist >= 0.34 && dist <= 0.58 && (nx < 0.22 || Math.abs(ny) > 0.26);
      const inDot = Math.hypot(nx - 0.14, ny) <= 0.11;

      if (inRing) {
        r = 255;
        g = 255;
        b = 255;
      } else if (inDot) {
        r = 196;
        g = 181;
        b = 253; // #C4B5FD
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw);

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function addDirToZip(zip, localDir, zipPrefix) {
  const entries = fs.readdirSync(localDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.endsWith('.zip')) continue;
    const fullPath = path.join(localDir, entry.name);
    const zipPath = zipPrefix ? `${zipPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      await addDirToZip(zip, fullPath, zipPath);
    } else {
      const content = fs.readFileSync(fullPath);
      zip.file(zipPath, content);
    }
  }
}

/** Fails the build if the shipped manifest references a missing file. */
function verifyManifestPaths(outDir) {
  const manifest = JSON.parse(fs.readFileSync(path.join(outDir, 'manifest.json'), 'utf8'));
  const required = [
    manifest.background?.service_worker,
    ...(manifest.content_scripts || []).flatMap((cs) => cs.js || []),
    manifest.options_ui?.page,
    ...Object.values(manifest.action?.default_icon || {}),
    ...Object.values(manifest.icons || {}),
  ];
  const missing = required.filter((p) => p && !fs.existsSync(path.join(outDir, p)));
  if (missing.length) {
    throw new Error(`Manifest references missing files: ${missing.join(', ')}`);
  }
  if (!fs.existsSync(path.join(outDir, 'options/options.js'))) {
    throw new Error('Compiled options/options.js is missing in dist-extension.');
  }
  console.log(`✔ Manifest paths verified (${required.filter(Boolean).length} references resolve)`);
}

async function buildExtension() {
  console.log('Building ClariAI Chrome Extension (Manifest V3)...');

  const config = resolveBackendConfig();
  if (!config.ok) {
    console.error(config.error);
    process.exit(1);
  }
  const explicitBackend = config.backendUrl;
  if (!config.explicit) {
    console.log(
      'No CLARIAI_BACKEND_URL set — baking the documented standing default backend URL. ' +
        'Set CLARIAI_BACKEND_URL=https://<your production origin> for a true production build.'
    );
  }
  if (isLocalDevBackendUrl(explicitBackend)) {
    console.log(`Baking explicit DEVELOPMENT backend URL into bundles: ${explicitBackend}`);
  } else {
    console.log(`Baking backend URL into all extension bundles: ${explicitBackend}`);
  }
  const produceZip = config.produceZip !== false;

  const backendDefine = {
    CLARIAI_BUILD_BACKEND_URL: JSON.stringify(explicitBackend),
  };

  const outDir = path.resolve('dist-extension');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  // 1. Bundle content script
  await esbuild.build({
    entryPoints: ['extension/content/index.ts'],
    bundle: true,
    outfile: path.join(outDir, 'content/content.js'),
    target: 'chrome100',
    format: 'iife',
    minify: false,
    sourcemap: true,
    define: backendDefine,
  });
  console.log('✔ Bundled content/content.js');

  // 2. Bundle service worker
  await esbuild.build({
    entryPoints: ['extension/background/serviceWorker.ts'],
    bundle: true,
    outfile: path.join(outDir, 'background/serviceWorker.js'),
    target: 'chrome100',
    format: 'esm',
    minify: false,
    sourcemap: true,
    define: backendDefine,
  });
  console.log('✔ Bundled background/serviceWorker.js');

  // 3. Bundle options page script
  await esbuild.build({
    entryPoints: ['extension/options/options.ts'],
    bundle: true,
    outfile: path.join(outDir, 'options/options.js'),
    target: 'chrome100',
    format: 'iife',
    minify: false,
    sourcemap: true,
    define: backendDefine,
  });
  fs.mkdirSync(path.join(outDir, 'options'), { recursive: true });
  const optionsHtml = fs
    .readFileSync('extension/options/options.html', 'utf8')
    .replace(/src=["']\.\/options\.ts["']/g, 'src="./options.js"');
  fs.writeFileSync(path.join(outDir, 'options/options.html'), optionsHtml, 'utf8');
  console.log('✔ Bundled options/options.js and copied options/options.html');

  // 3b. Bundle the offscreen PDF parser page (consent-based "Analyze this PDF"
  //     flow). Bundled as ESM so pdf.js ('pdfjs-dist') resolves from node_modules,
  //     plus the pdf.js module worker copied next to it.
  fs.mkdirSync(path.join(outDir, 'offscreen'), { recursive: true });
  await esbuild.build({
    entryPoints: ['extension/offscreen/pdf.ts'],
    bundle: true,
    outfile: path.join(outDir, 'offscreen/pdf.js'),
    target: 'chrome100',
    format: 'esm',
    minify: false,
    sourcemap: true,
  });
  // Worker MUST pair with the SAME pdfjs-dist build that gets bundled into
  // pdf.js (modern build), otherwise pdf.js throws a version-mismatch error.
  const pdfjsWorker = 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs';
  fs.copyFileSync(pdfjsWorker, path.join(outDir, 'offscreen/pdf.worker.min.mjs'));
  fs.copyFileSync('extension/offscreen/pdf.html', path.join(outDir, 'offscreen/pdf.html'));
  // Standard font data for NON-embedded base-14 PDF fonts (pdf.ts passes this
  // folder as `standardFontDataUrl`). Without it pdf.js logs a warning and
  // degrades metrics for plain Helvetica/Times documents.
  const standardFontsSrc = path.join('node_modules', 'pdfjs-dist', 'standard_fonts');
  const standardFontsOut = path.join(outDir, 'offscreen', 'standard-fonts');
  fs.mkdirSync(standardFontsOut, { recursive: true });
  for (const fontFile of fs.readdirSync(standardFontsSrc)) {
    fs.copyFileSync(path.join(standardFontsSrc, fontFile), path.join(standardFontsOut, fontFile));
  }
  console.log('✔ Bundled offscreen/pdf.js (+ pdf.js worker, + standard fonts)');

  // 4. Copy manifest.json
  fs.copyFileSync('extension/manifest.json', path.join(outDir, 'manifest.json'));

  // 5. Create simple SVG/PNG icons if missing
  const assetsDir = path.join(outDir, 'assets');
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }

  // Official ClariAI SVG & RGBA PNG icons matching the violet hexagonal emblem
  const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="128" height="128" fill="none">
    <defs>
      <linearGradient id="clari-violet-grad" x1="15" y1="10" x2="85" y2="90" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#9333EA" />
        <stop offset="50%" stop-color="#7C3AED" />
        <stop offset="100%" stop-color="#6D28D9" />
      </linearGradient>
    </defs>
    <path d="M 50 10 L 82 28.5 Q 86 31 86 35 L 86 65 Q 86 69 82 71.5 L 50 90 Q 46 92 42 90 L 18 71.5 Q 14 69 14 65 L 14 35 Q 14 31 18 28.5 L 50 10 Z" fill="url(#clari-violet-grad)" />
    <path d="M 66 35 C 60 28, 44 28, 36 36 C 28 44, 28 56, 36 64 C 44 72, 60 72, 66 65 L 60 59 C 56 64, 46 64, 42 59 C 37 54, 37 46, 42 41 C 46 36, 56 36, 60 41 Z" fill="#FFFFFF" />
    <circle cx="56" cy="50" r="4.5" fill="#C4B5FD" />
  </svg>`;

  fs.writeFileSync(path.join(assetsDir, 'icon-128.svg'), svgIcon);
  fs.writeFileSync(path.join(assetsDir, 'icon-48.svg'), svgIcon);
  fs.writeFileSync(path.join(assetsDir, 'icon-16.svg'), svgIcon);

  fs.writeFileSync(path.join(assetsDir, 'icon-16.png'), renderClariAiPng(16));
  fs.writeFileSync(path.join(assetsDir, 'icon-48.png'), renderClariAiPng(48));
  fs.writeFileSync(path.join(assetsDir, 'icon-128.png'), renderClariAiPng(128));

  // 6. Every shipped manifest reference must resolve to a real file.
  verifyManifestPaths(outDir);

  // 7. Packaging gate: the zip is produced with the baked backend URL clearly
  //    labeled. A distributable zip that local-localhost-testing ONLY (no zip)
  //    would break the website's extension-download flow, so the standing
  //    documented default is shipped with a loud warning instead; a "real"
  //    production origin replaces it via CLARIAI_BACKEND_URL — never guessed.
  if (produceZip) {
    const publicDir = path.resolve('public');
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }

    const zip = new JSZip();
    await addDirToZip(zip, outDir, 'clariai-extension');
    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    fs.writeFileSync(path.join(publicDir, 'clariai-extension.zip'), zipBuffer);
    console.log(
      isLocalDevBackendUrl(explicitBackend)
        ? `✔ Generated public/clariai-extension.zip (DEVELOPMENT backend baked in — for self-host testing only)`
        : `✔ Generated public/clariai-extension.zip (backend origin: ${explicitBackend})`
    );
  } else {
    console.log(
      '⤼ Development build: distributable zip skipped. ' +
        'Produce a production package with CLARIAI_BACKEND_URL=https://<your ClariAI origin> ' +
        '(the production URL must be explicitly supplied, never guessed).'
    );
  }

  console.log('✔ Manifest and assets copied to dist-extension/');
  console.log('Build complete! Ready to load in Chrome/Edge via "Load unpacked" pointing to dist-extension/.');
  process.exit(0);
}

buildExtension().catch((err) => {
  console.error('Extension build failed:', err);
  process.exit(1);
});
