import React from 'react';
import AIInterviewEngine from './AIInterviewEngine';

function App() {
  const apiKey = process.env.REACT_APP_ANTHROPIC_API_KEY;
  return <AIInterviewEngine anthropicApiKey={apiKey} />;
}

export default App;