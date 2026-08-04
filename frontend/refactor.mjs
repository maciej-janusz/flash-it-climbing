import fs from 'fs';
import path from 'path';

const SRC_DIR = process.cwd();

// Helper to safely move a file and create directories
function moveFile(src, dest) {
  if (!fs.existsSync(src)) {
    console.log(`Skipping (not found): ${src}`);
    return;
  }
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  fs.renameSync(src, dest);
  console.log(`Moved: ${src} -> ${dest}`);
}

// 1. Move files
const moves = [
  // Hooks
  ['lib/hooks.ts', 'hooks/useDebouncedCallback.ts'],
  
  // Layout components
  ['components/Header.tsx', 'components/layout/Header.tsx'],
  ['components/SearchBar.tsx', 'components/layout/SearchBar.tsx'],
  ['components/LocaleSwitcher.tsx', 'components/layout/LocaleSwitcher.tsx'],
  
  // API files
  ['lib/api.ts', 'lib/api/api.ts'],
  ['lib/authApi.ts', 'lib/api/authApi.ts'],
  ['lib/betaApi.ts', 'lib/api/betaApi.ts'],
  ['lib/chatApi.ts', 'lib/api/chatApi.ts'],
  ['lib/routebaseApi.ts', 'lib/api/routebaseApi.ts'],
  ['lib/serverApi.ts', 'lib/api/serverApi.ts'],
  ['lib/topoApi.ts', 'lib/api/topoApi.ts'],
  
  // Utils
  ['lib/geo.ts', 'lib/utils/geo.ts'],
  ['lib/grades.ts', 'lib/utils/grades.ts'],
  ['lib/image.ts', 'lib/utils/image.ts'],
  ['lib/canvas.ts', 'lib/utils/canvas.ts'],
  ['lib/utils.ts', 'lib/utils/utils.ts'],
  
  // Auth Actions
  ['lib/authActions.ts', 'components/auth/actions.ts'],
  
  // Forms
  ['components/forms/CragForm.tsx', 'components/crag/CragForm.tsx'],
  ['components/forms/RouteDetailsForm.tsx', 'components/crag/RouteDetailsForm.tsx'],
];

moves.forEach(([src, dest]) => moveFile(path.join(SRC_DIR, src), path.join(SRC_DIR, dest)));

// 2. Update imports globally
const replacements = [
  { from: '@/lib/hooks', to: '@/hooks/useDebouncedCallback' },
  { from: '@/components/Header', to: '@/components/layout/Header' },
  { from: '@/components/SearchBar', to: '@/components/layout/SearchBar' },
  { from: '@/components/LocaleSwitcher', to: '@/components/layout/LocaleSwitcher' },
  { from: '@/lib/api', to: '@/lib/api/api' },
  { from: '@/lib/authApi', to: '@/lib/api/authApi' },
  { from: '@/lib/betaApi', to: '@/lib/api/betaApi' },
  { from: '@/lib/chatApi', to: '@/lib/api/chatApi' },
  { from: '@/lib/routebaseApi', to: '@/lib/api/routebaseApi' },
  { from: '@/lib/serverApi', to: '@/lib/api/serverApi' },
  { from: '@/lib/topoApi', to: '@/lib/api/topoApi' },
  { from: '@/lib/geo', to: '@/lib/utils/geo' },
  { from: '@/lib/grades', to: '@/lib/utils/grades' },
  { from: '@/lib/image', to: '@/lib/utils/image' },
  { from: '@/lib/canvas', to: '@/lib/utils/canvas' },
  { from: '@/lib/utils', to: '@/lib/utils/utils' },
  { from: '@/lib/authActions', to: '@/components/auth/actions' },
  { from: '@/components/forms/CragForm', to: '@/components/crag/CragForm' },
  { from: '@/components/forms/RouteDetailsForm', to: '@/components/crag/RouteDetailsForm' }
];

function replaceInFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let originalContent = content;
  
  for (const { from, to } of replacements) {
    // We use a regex to match imports exactly, e.g. from '@/lib/api' or from "@/lib/api"
    // Also support cases where there is an extension like '@/lib/api.ts' or something, though rare.
    // Replace with a string
    const regex1 = new RegExp(`['"]${from}['"]`, 'g');
    content = content.replace(regex1, `"${to}"`);
  }
  
  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf8');
    // console.log(`Updated imports in: ${filePath}`);
  }
}

function traverse(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      if (!['node_modules', '.next', 'public'].includes(file)) {
        traverse(fullPath);
      }
    } else if (fullPath.endsWith('.ts') || fullPath.endsWith('.tsx') || fullPath.endsWith('.js') || fullPath.endsWith('.jsx')) {
      replaceInFile(fullPath);
    }
  }
}

console.log('Updating imports...');
traverse(SRC_DIR);
console.log('Done!');
