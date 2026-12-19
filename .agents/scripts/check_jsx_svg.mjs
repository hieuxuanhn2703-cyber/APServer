import { readFileSync } from 'node:fs';

// PreToolUse hook: catches kebab-case SVG attributes in frontend/src/**/*.{jsx,tsx} before writing.
// Always fails open with {"decision":"allow"} on any unexpected input format.
function allow() {
  process.stdout.write(JSON.stringify({ decision: 'allow' }));
}

const ATTR_MAP = {
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'stroke-dasharray': 'strokeDasharray',
  'stroke-dashoffset': 'strokeDashoffset',
  'stroke-miterlimit': 'strokeMiterlimit',
  'stroke-opacity': 'strokeOpacity',
  'fill-rule': 'fillRule',
  'fill-opacity': 'fillOpacity',
  'clip-rule': 'clipRule',
  'clip-path': 'clipPath',
  'stop-color': 'stopColor',
  'stop-opacity': 'stopOpacity',
  'text-anchor': 'textAnchor',
  'dominant-baseline': 'dominantBaseline',
  'marker-start': 'markerStart',
  'marker-mid': 'markerMid',
  'marker-end': 'markerEnd',
  'font-size': 'fontSize',
  'font-weight': 'fontWeight',
  'font-family': 'fontFamily',
};

const attrPattern = new RegExp(`\\b(${Object.keys(ATTR_MAP).join('|')})\\s*=`, 'g');

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

try {
  const raw = readFileSync(0, 'utf8').trim();
  if (!raw) {
    allow();
    process.exit(0);
  }

  const payload = JSON.parse(raw);
  const args = payload?.toolCall?.args || {};
  const targetPath = String(args.Path || args.path || '').replace(/\\/g, '/');

  const isFrontendJsx =
    /(?:^|\/)frontend\/src\/.+\.(jsx|tsx)$/.test(targetPath);

  if (!isFrontendJsx) {
    allow();
    process.exit(0);
  }

  const textsToCheck = [];
  if (typeof args.Content === 'string') textsToCheck.push(args.Content);
  if (typeof args.Replacement === 'string') textsToCheck.push(args.Replacement);
  if (Array.isArray(args.Edits)) {
    for (const edit of args.Edits) {
      if (typeof edit?.Replacement === 'string') textsToCheck.push(edit.Replacement);
    }
  }

  const combined = stripComments(textsToCheck.join('\n'));
  const matches = [...new Set([...combined.matchAll(attrPattern)].map((m) => m[1]))];

  if (matches.length > 0) {
    const hints = matches.map((k) => `${k} -> ${ATTR_MAP[k] || k}`).join(', ');
    process.stdout.write(
      JSON.stringify({
        decision: 'deny',
        reason: `Kebab-case SVG attribute(s) detected in React JSX (${targetPath}): ${hints}. Use camelCase props in JSX to prevent React console warnings.`,
      })
    );
    process.exit(0);
  }

  allow();
} catch {
  allow();
}
