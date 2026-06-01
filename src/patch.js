const fs = require('fs');
let code = fs.readFileSync('AIInterviewEngine.jsx', 'utf8');

const newFn = `const callAnthropicAPI = async (prompt, maxTokens = 1000) => {
    try {
      const response = await fetch('/api/anthropic/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: maxTokens,
          messages: [{ role: 'user', content: prompt }]
        }),
      });
      const data = await response.json();
      if (data.content && data.content[0]) {
        const text = data.content[0].text;
        try { return JSON.parse(text.replace(/\`\`\`json|\`\`\`/g, '').trim()); }
        catch { return text; }
      }
    } catch (err) { console.error(err); }
    return null;
  };`;

const regex = /const callAnthropicAPI = async[\s\S]*?return null;\s*\};/;
if (regex.test(code)) {
  code = code.replace(regex, newFn);
  fs.writeFileSync('AIInterviewEngine.jsx', code);
  console.log('SUCCESS - function replaced!');
} else {
  console.log('PATTERN NOT FOUND - showing function location:');
  const idx = code.indexOf('const callAnthropicAPI');
  console.log('Found at index:', idx);
  console.log('Context:', code.substring(idx, idx + 100));
}