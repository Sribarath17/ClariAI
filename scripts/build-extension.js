import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { resolveBackendConfig, isLocalDevBackendUrl } from './extension-config.js';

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
  fs.copyFileSync('extension/options/options.html', path.join(outDir, 'options/options.html'));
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

  // Simple SVG icon placeholder data URI for extension icon
  const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
    <rect width="128" height="128" rx="28" fill="#7C3AED"/>
    <text x="64" y="86" font-family="-apple-system, sans-serif" font-size="76" font-weight="900" fill="#ffffff" text-anchor="middle">C</text>
  </svg>`;

  fs.writeFileSync(path.join(assetsDir, 'icon-128.svg'), svgIcon);
  fs.writeFileSync(path.join(assetsDir, 'icon-48.svg'), svgIcon);
  fs.writeFileSync(path.join(assetsDir, 'icon-16.svg'), svgIcon);

  // Also create base64 1x1 transparent/indigo PNG placeholders so Chrome doesn't error on missing png
  const png1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  fs.writeFileSync(path.join(assetsDir, 'icon-16.png'), png1x1);
  fs.writeFileSync(path.join(assetsDir, 'icon-48.png'), png1x1);
  fs.writeFileSync(path.join(assetsDir, 'icon-128.png'), png1x1);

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
