const fs = require('fs');
let code = fs.readFileSync('AIInterviewEngine.jsx', 'utf8');

// Remove the anthropicApiKey check that blocks the function
code = code.replace(
  `if (!anthropicApiKey) {
      setSetupStatus('');
      return;
    }`,
  `// key check removed`
);

fs.writeFileSync('AIInterviewEngine.jsx', code);
console.log('DONE');