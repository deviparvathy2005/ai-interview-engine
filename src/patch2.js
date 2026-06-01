const fs = require('fs');
let code = fs.readFileSync('AIInterviewEngine.jsx', 'utf8');

code = code.replace(
  /['"`]Anthropic API key is missing[\s\S]*?['"`]/g,
  "''"
);

fs.writeFileSync('AIInterviewEngine.jsx', code);
console.log('DONE');