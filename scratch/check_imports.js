const fs = require('fs');
const path = require('path');

const files = [
  'src/services/evidenceService.js',
  'src/services/blockchainService.js',
  'src/services/insuranceService.js',
  'src/services/storageService.js',
  'src/components/QRCodeCard.js',
  'src/screens/FIRScreen.js',
  'src/screens/DashboardScreen.js',
  'src/screens/EvidenceVerificationScreen.js',
  'src/screens/InsuranceClaimScreen.js',
  'src/screens/BlockchainDetailsScreen.js',
  'src/screens/TimelineScreen.js',
  'src/screens/EvidenceAPIScreen.js',
];

let errors = [];
files.forEach(f => {
  const content = fs.readFileSync(f, 'utf8');
  const imports = [...content.matchAll(/from ['"](\.\.[/\\][^'"]+)['"]/g)].map(m => m[1]);
  imports.forEach(imp => {
    const base = path.resolve(path.dirname(f), imp);
    const exts = ['', '.js', '/index.js'];
    const exists = exts.some(ext => fs.existsSync(base + ext));
    if (!exists) errors.push(f + ' -> ' + imp);
  });
});

if (errors.length === 0) {
  console.log('All imports resolved OK');
} else {
  console.log('MISSING IMPORTS:');
  errors.forEach(e => console.log('  ' + e));
}
