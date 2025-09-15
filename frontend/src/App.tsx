import React, { useState } from 'react';
import './App.css';

interface QuestionResponse {
  answer: string;
  timestamp: string;
}

function App() {
  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState<QuestionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question }),
      });

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data: QuestionResponse = await res.json();
      setResponse(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setQuestion('');
    setResponse(null);
    setError(null);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>OncoAgent</h1>
        <p>AI-Powered Oncology Assistant</p>
      </header>

      <main className="App-main">
        <div className="chat-container">
          <form onSubmit={handleSubmit} className="question-form">
            <div className="input-group">
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask your oncology-related question here..."
                className="question-input"
                rows={4}
                disabled={loading}
              />
            </div>
            <div className="button-group">
              <button 
                type="submit" 
                disabled={loading || !question.trim()}
                className="submit-button"
              >
                {loading ? 'Processing...' : 'Ask Question'}
              </button>
              <button 
                type="button" 
                onClick={handleReset}
                className="reset-button"
                disabled={loading}
              >
                Clear
              </button>
            </div>
          </form>

          {error && (
            <div className="error-message">
              <h3>Error:</h3>
              <p>{error}</p>
            </div>
          )}

          {response && (
            <div className="response-container">
              <h3>Response:</h3>
              <div className="response-content">
                <p>{response.answer}</p>
                <small className="timestamp">
                  Received at: {response.timestamp}
                </small>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
