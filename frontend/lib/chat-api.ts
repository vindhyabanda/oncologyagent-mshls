/**
 * API service for communicating with the OncoAgent backend chat endpoints
 */

// API Configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface ChatRequest {
  message: string;
  session_id?: string;
  patient_id?: string;
}

export interface ChatResponse {
  response: string;
  session_id: string;
  timestamp: string;
}

export interface ResetResponse {
  message: string;
  session_id: string;
  timestamp: string;
}

export class ChatAPIError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ChatAPIError';
  }
}

/**
 * Send a message to the chat API and get a response
 */
export async function sendChatMessage(request: ChatRequest): Promise<ChatResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new ChatAPIError(response.status, `Chat API error: ${errorText}`);
    }

    const data: ChatResponse = await response.json();
    return data;
  } catch (error) {
    if (error instanceof ChatAPIError) {
      throw error;
    }
    
    // Handle network errors or other issues
    throw new ChatAPIError(
      0, 
      `Network error: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Reset chat history for a specific session or all sessions
 */
export async function resetChatHistory(sessionId?: string): Promise<ResetResponse> {
  try {
    const url = new URL(`${API_BASE_URL}/chat/reset`);
    if (sessionId) {
      url.searchParams.append('session_id', sessionId);
    }

    const response = await fetch(url.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new ChatAPIError(response.status, `Reset API error: ${errorText}`);
    }

    const data: ResetResponse = await response.json();
    return data;
  } catch (error) {
    if (error instanceof ChatAPIError) {
      throw error;
    }
    
    throw new ChatAPIError(
      0, 
      `Network error: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Check if the backend API is healthy
 */
export async function checkAPIHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`);
    return response.ok;
  } catch {
    return false;
  }
}