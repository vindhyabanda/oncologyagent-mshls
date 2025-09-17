'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Bot, User, Loader2 } from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface AIChatInterfaceProps {
  patientId?: string;
  patientData?: any;
}

export function AIChatInterface({ patientId, patientData }: AIChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: `Hello! I'm your AI assistant for oncology consultation. I can help you analyze patient data, discuss staging criteria, and provide insights on treatment options. How can I assist you today?`,
      timestamp: new Date()
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputMessage.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      // Simulate AI response for now - in production, this would call your AI service
      const aiResponse = await simulateAIResponse(userMessage.content, patientId, patientData);
      
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: aiResponse,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Error getting AI response:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'I apologize, but I encountered an error processing your request. Please try again.',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatTime = (timestamp: Date) => {
    return timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <Card className="h-96 flex flex-col">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Bot className="h-5 w-5 text-primary" />
          AI Oncology Assistant
          {patientId && (
            <span className="text-sm font-normal text-muted-foreground">
              - Patient {patientId}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="flex-1 flex flex-col p-0">
        {/* Messages Area */}
        <ScrollArea className="flex-1 px-4" ref={scrollAreaRef}>
          <div className="space-y-4 pb-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {message.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                )}
                
                <div className={`max-w-[80%] ${message.role === 'user' ? 'order-first' : ''}`}>
                  <div
                    className={`rounded-lg px-3 py-2 ${
                      message.role === 'user'
                        ? 'bg-primary text-primary-foreground ml-auto'
                        : 'bg-muted'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 px-1">
                    {formatTime(message.timestamp)}
                  </p>
                </div>

                {message.role === 'user' && (
                  <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 mt-1">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}
            
            {isLoading && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
                  <Loader2 className="h-4 w-4 text-primary animate-spin" />
                </div>
                <div className="bg-muted rounded-lg px-3 py-2">
                  <p className="text-sm text-muted-foreground">AI is thinking...</p>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="border-t p-4">
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask about diagnosis, staging, treatment options..."
              disabled={isLoading}
              className="flex-1"
            />
            <Button
              onClick={handleSendMessage}
              disabled={!inputMessage.trim() || isLoading}
              size="sm"
              className="px-3"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Simulate AI response - replace with actual AI service integration
async function simulateAIResponse(userMessage: string, patientId?: string, patientData?: any): Promise<string> {
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

  const message = userMessage.toLowerCase();
  
  // Context-aware responses based on patient data
  if (patientId === 'PAT40121') {
    if (message.includes('staging') || message.includes('stage')) {
      return `Based on the mammography images for patient ${patientId}, I can help analyze the TNM staging criteria. The bilateral mammography shows areas that require careful evaluation for potential malignancy. Would you like me to walk through the specific imaging findings and their staging implications?`;
    }
    
    if (message.includes('treatment') || message.includes('therapy')) {
      return `For patient ${patientId}, treatment options should be considered based on the final staging results. The mammography findings suggest we should discuss surgical options, radiation therapy considerations, and potential systemic therapy. What specific aspect of treatment planning would you like to focus on?`;
    }
    
    if (message.includes('prognosis') || message.includes('outcome')) {
      return `The prognosis for patient ${patientId} will depend on several factors including final staging, histological type, hormone receptor status, and overall health. Based on the current imaging, we should discuss both short-term and long-term prognostic factors. What specific prognostic elements are you most concerned about?`;
    }
  }

  // General oncology responses
  if (message.includes('staging')) {
    return `TNM staging is crucial for treatment planning. T describes the primary tumor size and extent, N indicates lymph node involvement, and M represents distant metastases. Each component helps determine the overall stage and appropriate treatment approach. What specific staging question can I help clarify?`;
  }
  
  if (message.includes('treatment') || message.includes('therapy')) {
    return `Treatment approaches depend on cancer type, stage, patient condition, and molecular characteristics. Standard options include surgery, radiation, chemotherapy, targeted therapy, and immunotherapy. What type of cancer and treatment modality are you considering?`;
  }
  
  if (message.includes('diagnosis') || message.includes('diagnostic')) {
    return `Accurate diagnosis requires correlation of clinical presentation, imaging findings, and histopathological results. I can help interpret findings and suggest additional diagnostic workup if needed. What specific diagnostic challenge are you facing?`;
  }

  // Default responses
  const responses = [
    `That's an excellent question about oncology care. Based on current guidelines and best practices, I can provide insights on diagnostic approaches, staging criteria, and treatment options. Could you provide more specific details about what you'd like to discuss?`,
    
    `I'm here to assist with your oncology consultation. Whether you need help with staging criteria, treatment protocols, or prognostic factors, I can provide evidence-based guidance. What specific aspect of patient care would you like to explore?`,
    
    `As your AI oncology assistant, I can help analyze patient data, review staging systems, discuss treatment algorithms, and provide current therapeutic recommendations. What particular clinical scenario would you like assistance with?`
  ];
  
  return responses[Math.floor(Math.random() * responses.length)];
}