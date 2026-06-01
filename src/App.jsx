import React from 'react';
import AIInterviewEngine from './AIInterviewEngine';

function App() {
  // Replace with your actual Anthropic API key
  // Get it from: https://console.anthropic.com/
  const ANTHROPIC_API_KEY = process.env.REACT_APP_ANTHROPIC_API_KEY || '';

  return (
    <div>
      <AIInterviewEngine anthropicApiKey={ANTHROPIC_API_KEY} />
    </div>
  );
}

export default App;