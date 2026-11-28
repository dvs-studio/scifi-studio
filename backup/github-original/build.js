/**
 * Sci-Fi Designer Studio - Build Script (build.js)
 * Dependency-free builder that injects canonical shared header and footer fragments
 * into all five HTML files (index, pcb-editor, line-generator, texture-generator, texture-mode)
 * so they are immediately runnable offline via file:// without runtime fetch().
 */
import fs from 'fs';
import path from 'path';

const HEADER_FILE = 'shared-header.html';
const FOOTER_FILE = 'shared-footer.html';

const TARGET_FILES = [
  'index.html',
  'pcb-editor.html',
  'line-generator.html',
  'texture-generator.html',
  'texture-mode.html'
];

function build() {
  console.log('--- Sci-Fi Designer Studio Build ---');

  if (!fs.existsSync(HEADER_FILE) || !fs.existsSync(FOOTER_FILE)) {
    console.error('Error: Missing shared-header.html or shared-footer.html');
    process.exit(1);
  }

  const headerContent = fs.readFileSync(HEADER_FILE, 'utf8').trim();
  const footerContent = fs.readFileSync(FOOTER_FILE, 'utf8').trim();

  const headerRegex = /<!--\s*INJECT_SHARED_HEADER\s*-->[\s\S]*?<!--\s*\/INJECT_SHARED_HEADER\s*-->/i;
  const footerRegex = /<!--\s*INJECT_SHARED_FOOTER\s*-->[\s\S]*?<!--\s*\/INJECT_SHARED_FOOTER\s*-->/i;

  const wrappedHeader = `<!-- INJECT_SHARED_HEADER -->\n${headerContent}\n<!-- /INJECT_SHARED_HEADER -->`;
  const wrappedFooter = `<!-- INJECT_SHARED_FOOTER -->\n${footerContent}\n<!-- /INJECT_SHARED_FOOTER -->`;

  TARGET_FILES.forEach((file) => {
    if (!fs.existsSync(file)) {
      console.warn(`File ${file} does not exist yet, skipping injection.`);
      return;
    }

    let content = fs.readFileSync(file, 'utf8');
    let modified = false;

    if (headerRegex.test(content)) {
      content = content.replace(headerRegex, wrappedHeader);
      modified = true;
    }

    if (footerRegex.test(content)) {
      content = content.replace(footerRegex, wrappedFooter);
      modified = true;
    }

    if (modified) {
      fs.writeFileSync(file, content, 'utf8');
      console.log(`✓ Injected shared fragments into ${file}`);
    } else {
      console.log(`ℹ No injection markers found in ${file}`);
    }
  });

  console.log('Build complete. All files are ready for file:// and HTTP opening.');
}

build();
