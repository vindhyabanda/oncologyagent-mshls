#!/usr/bin/env python3
"""
Chat service module for OncoAgent backend.

Provides Azure OpenAI chat functionality with conversation history management.
Adapted from chat_test.py to work as a service in the FastAPI backend.
"""

import os
import sys
from typing import Optional, Dict, Any
import dotenv
from azure.identity import DefaultAzureCredential

# Load environment variables from .env file
dotenv.load_dotenv()

# Semantic Kernel imports
from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.open_ai import (
    AzureChatCompletion,
    AzureChatPromptExecutionSettings,
)
from semantic_kernel.contents import ChatHistory, ChatMessageContent, AuthorRole


class ChatService:
    """
    Service class for handling Azure OpenAI chat interactions with conversation history.
    """
    
    def __init__(self):
        self.kernel: Optional[Kernel] = None
        self.chat_service: Optional[AzureChatCompletion] = None
        self.settings: Optional[AzureChatPromptExecutionSettings] = None
        self._initialized = False
    
    def _read_env(self, name: str) -> str:
        """Read required environment variable."""
        v = os.getenv(name, "").strip()
        if not v:
            raise ValueError(f"Missing required environment variable: {name}")
        return v
    
    def _build_token_provider(self):
        """
        Returns a callable that SK will invoke to get a fresh AAD bearer token for AOAI.
        """
        try:
            credential = DefaultAzureCredential(exclude_interactive_browser_credential=False)

            def _provider() -> str:
                token = credential.get_token("https://cognitiveservices.azure.com/.default")
                return token.token

            return _provider
        except Exception as e:
            raise RuntimeError(f"Failed to create Azure credential provider: {str(e)}")
    
    async def initialize(self):
        """Initialize the chat service with Azure OpenAI connection."""
        if self._initialized:
            return
        
        try:
            # Read required environment variables
            endpoint = self._read_env("AZURE_OPENAI_ENDPOINT")
            deployment = self._read_env("AZURE_OPENAI_CHAT_DEPLOYMENT")
            api_version = self._read_env("AZURE_OPENAI_API_VERSION")
            
            # Build SK Kernel and AOAI chat service
            self.kernel = Kernel()
            token_provider = self._build_token_provider()
            
            self.chat_service = AzureChatCompletion(
                service_id="azure-openai-chat",
                deployment_name=deployment,
                endpoint=endpoint,
                api_version=api_version,
                ad_token_provider=token_provider,
            )
            
            self.kernel.add_service(self.chat_service)
            
            # Set up generation settings
            self.settings = AzureChatPromptExecutionSettings()
            
            self._initialized = True
            
        except Exception as e:
            raise RuntimeError(f"Failed to initialize chat service: {str(e)}")
    
    def create_new_chat_history(self) -> ChatHistory:
        """Create a new chat history with system prompt."""
        history = ChatHistory()
        history.add_message(
            ChatMessageContent(
                role=AuthorRole.SYSTEM,
                content=(
                    "You are a helpful oncology assistant. You provide accurate, evidence-based "
                    "information about cancer diagnosis, staging, and treatment. Keep responses "
                    "clear and professional. If asked about specific medical advice, remind users "
                    "to consult with their healthcare providers."
                ),
            )
        )
        return history
    
    async def send_message(self, message: str, chat_history: ChatHistory) -> str:
        """
        Send a message and get response while maintaining chat history.
        
        Args:
            message: User's message
            chat_history: Current conversation history
            
        Returns:
            Assistant's response text
        """
        if not self._initialized:
            await self.initialize()
        
        # Add user message to history
        chat_history.add_message(
            ChatMessageContent(role=AuthorRole.USER, content=message)
        )
        
        # Get response from Azure OpenAI
        assistant_msg: ChatMessageContent = await self.chat_service.get_chat_message_content(
            chat_history=chat_history,
            settings=self.settings,
            kernel=self.kernel,
        )
        
        # Add assistant response to history
        chat_history.add_message(assistant_msg)
        
        return assistant_msg.content or ""


# Global chat service instance
chat_service = ChatService()