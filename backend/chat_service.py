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
import logging

from patient_data_connection import get_patient_data, get_staging_info

# Configure logging
logger = logging.getLogger(__name__)

# Load environment variables from .env file
dotenv.load_dotenv()
logger.info("Environment variables loaded in chat_service")

# Semantic Kernel imports
from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.open_ai import (
    AzureChatCompletion,
    AzureChatPromptExecutionSettings,
)
from semantic_kernel.contents import ChatHistory, ChatMessageContent, AuthorRole

NOTE_BASE_URL = "https://sam-patient-viewer.com"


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
        logger.debug(
            f"Reading environment variable {name}: {'present' if v else 'missing'}"
        )
        if not v:
            logger.error(f"Missing required environment variable: {name}")
            raise ValueError(f"Missing required environment variable: {name}")
        return v

    def _build_token_provider(self):
        """
        Returns a callable that SK will invoke to get a fresh AAD bearer token for AOAI.
        """
        logger.info("Building Azure credential token provider...")
        try:
            credential = DefaultAzureCredential(
                exclude_interactive_browser_credential=False
            )
            logger.info("Azure credential created successfully")

            def _provider() -> str:
                logger.debug("Getting Azure token...")
                token = credential.get_token(
                    "https://cognitiveservices.azure.com/.default"
                )
                logger.debug("Azure token obtained successfully")
                return token.token

            return _provider
        except Exception as e:
            logger.error(
                f"Failed to create Azure credential provider: {str(e)}", exc_info=True
            )
            raise RuntimeError(f"Failed to create Azure credential provider: {str(e)}")

    async def initialize(self):
        """Initialize the chat service with Azure OpenAI connection."""
        if self._initialized:
            logger.info("Chat service already initialized")
            return

        logger.info("Starting chat service initialization...")
        try:
            # Read required environment variables
            logger.info("Reading Azure OpenAI environment variables...")
            endpoint = self._read_env("AZURE_OPENAI_ENDPOINT")
            deployment = self._read_env("AZURE_OPENAI_CHAT_DEPLOYMENT")
            api_version = self._read_env("AZURE_OPENAI_API_VERSION")

            logger.info(f"Using endpoint: {endpoint}")
            logger.info(f"Using deployment: {deployment}")
            logger.info(f"Using API version: {api_version}")

            # Build SK Kernel and AOAI chat service
            logger.info("Creating Semantic Kernel...")
            self.kernel = Kernel()

            logger.info("Building token provider...")
            token_provider = self._build_token_provider()

            logger.info("Creating Azure Chat Completion service...")
            self.chat_service = AzureChatCompletion(
                service_id="azure-openai-chat",
                deployment_name=deployment,
                endpoint=endpoint,
                api_version=api_version,
                ad_token_provider=token_provider,
            )

            logger.info("Adding chat service to kernel...")
            self.kernel.add_service(self.chat_service)

            # Set up generation settings
            logger.info("Setting up generation settings...")
            self.settings = AzureChatPromptExecutionSettings()

            self._initialized = True
            logger.info("Chat service initialization completed successfully")

        except Exception as e:
            logger.error(f"Failed to initialize chat service: {str(e)}", exc_info=True)
            raise RuntimeError(f"Failed to initialize chat service: {str(e)}")

    def create_new_chat_history(self, patient_id: Optional[str] = None) -> ChatHistory:
        """Create a new chat history with system prompt."""
        logger.info(
            f"Creating new chat history with system prompt for patient_id: {patient_id}"
        )
        DEFAULT_SYSTEM_PROMPT = (
            "You are a helpful oncology assistant. You provide accurate, evidence-based "
            "information about cancer diagnosis, staging, and treatment. Keep responses "
            "clear and professional. If asked about specific medical advice, remind users "
            "to consult with their healthcare providers."
        )
        if patient_id:
            try:
                patient_data = get_patient_data(patient_id)
                staging_info = get_staging_info(patient_id)

                system_prompt = (
                    "You are a helpful oncology assistant. You provide accurate, evidence-based "
                    "information about cancer diagnosis, staging, and treatment. Keep responses "
                    "clear and professional. If asked about specific medical advice, remind users "
                    "to consult with their healthcare providers. The patient data below is from "
                    "the patient's records."
                    "\n\n"
                    "To reference clinical notes, use markdown syntax [display_text](url) and "
                    "create a hyperlink using the note ID as "
                    f"'{NOTE_BASE_URL}/{patient_id}/<note_id>' "
                    "where note_id is the actual ID of the note. "
                    "Use footnote-style references (e.g. [1]) as the display text for the hyperlink. "
                    f"For example, [[2]]('{NOTE_BASE_URL}/{patient_id}/0000:000001')"
                    "\n\n"
                    "The staging information is automatically generated by "
                    "a LLM and includes reasoning and evidence from the patient's clinical notes "
                    "and reports. Answer user questions based on this information.\n\n"
                    f"Patient Data: {patient_data}\n\n"
                    f"Staging Information: {staging_info.model_dump()}\n\n"
                )
                logger.debug(f"System prompt with patient data: {system_prompt}...")
            except Exception as e:
                logger.error(
                    f"Error retrieving patient data for system prompt: {str(e)}",
                    exc_info=True,
                )
                system_prompt = DEFAULT_SYSTEM_PROMPT
        else:
            system_prompt = DEFAULT_SYSTEM_PROMPT

        history = ChatHistory()
        history.add_message(
            ChatMessageContent(
                role=AuthorRole.SYSTEM,
                content=system_prompt,
            )
        )
        logger.info("Chat history created successfully")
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
        logger.info(f"Sending message: {message[:100]}...")

        if not self._initialized:
            logger.info("Chat service not initialized, initializing now...")
            await self.initialize()

        # Add user message to history
        logger.debug("Adding user message to chat history")
        chat_history.add_message(
            ChatMessageContent(role=AuthorRole.USER, content=message)
        )

        # Log full chat history with actual message content for debugging
        logger.debug("=== FULL CHAT HISTORY ===")
        for i, msg in enumerate(chat_history.messages):
            role = msg.role.value if hasattr(msg.role, "value") else str(msg.role)
            content = msg.content if msg.content else "[No content]"
            logger.debug(f"Message {i+1} [{role}]: {content}")
        logger.debug("=== END CHAT HISTORY ===")

        # Get response from Azure OpenAI
        logger.info("Sending request to Azure OpenAI...")
        try:
            assistant_msg = await self.chat_service.get_chat_message_content(
                chat_history=chat_history,
                settings=self.settings,
                kernel=self.kernel,
            )

            if assistant_msg is None:
                logger.error("Received None response from Azure OpenAI")
                raise RuntimeError("No response received from Azure OpenAI")

            logger.info(
                f"Received response from Azure OpenAI: {str(assistant_msg.content)[:100]}..."
            )

            # Add assistant response to history
            chat_history.add_message(assistant_msg)

            return assistant_msg.content or ""

        except Exception as e:
            logger.error(
                f"Error getting response from Azure OpenAI: {str(e)}", exc_info=True
            )
            raise


# Global chat service instance
chat_service = ChatService()
logger.info("Global chat service instance created")
