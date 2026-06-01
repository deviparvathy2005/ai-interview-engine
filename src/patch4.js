const fs = require('fs');
let code = fs.readFileSync('AIInterviewEngine.jsx', 'utf8');

// Remove ALL anthropicApiKey checks
while (code.includes('if (!anthropicApiKey)')) {
  code = code.replace(
    /if \(!anthropicApiKey\) \{[\s\S]*?\}/,
    '// removed'
  );
}

fs.writeFileSync('AIInterviewEngine.jsx', code);
console.log('Done! Removed', (code.match(/anthropicApiKey/g) || []).length, 'remaining references');