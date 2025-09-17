#!/usr/bin/env python3
"""
semantic_kernel_aoai_chat_demo.py

A minimal chat-with-history demo using Semantic Kernel (Python)
with identity-based authentication (AAD) to Azure OpenAI.

Environment variables required:
  AZURE_OPENAI_ENDPOINT              e.g., "https://my-aoai-instance.openai.azure.com"
  AZURE_OPENAI_CHAT_DEPLOYMENT       e.g., "gpt-4o-mini" (your AOAI chat *deployment* name)
  AZURE_OPENAI_API_VERSION           e.g., "2024-10-21" (or the version your resource supports)

Optional (used by DefaultAzureCredential if relevant to your setup):
  AZURE_TENANT_ID
  AZURE_CLIENT_ID
  AZURE_CLIENT_SECRET
  AZURE_AUTHORITY_HOST

Install deps:
  pip install semantic-kernel azure-identity
"""
# %%
import asyncio
import os
import sys
from typing import List
import dotenv

from azure.identity import DefaultAzureCredential

# Semantic Kernel imports (compatible with SK >= 1.12)
from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.open_ai import (
    AzureChatCompletion,
    AzureChatPromptExecutionSettings,
)
from semantic_kernel.contents import ChatHistory, ChatMessageContent, AuthorRole


# %%

def _read_env(name: str) -> str:
    v = os.getenv(name, "").strip()
    if not v:
        print(f"ERROR: Missing required environment variable: {name}", file=sys.stderr)
        sys.exit(1)
    return v


def build_token_provider():
    """
    Returns a callable that SK will invoke to get a fresh AAD bearer token for AOAI.
    The scope for Azure OpenAI is the Cognitive Services default scope:
        "https://cognitiveservices.azure.com/.default"
    """
    credential = DefaultAzureCredential(exclude_interactive_browser_credential=False)

    def _provider() -> str:
        token = credential.get_token("https://cognitiveservices.azure.com/.default")
        return token.token

    return _provider


async def main():
    # --- Read required env vars ---
    endpoint = _read_env("AZURE_OPENAI_ENDPOINT")
    deployment = _read_env("AZURE_OPENAI_CHAT_DEPLOYMENT")
    api_version = _read_env("AZURE_OPENAI_API_VERSION")

    # --- Build SK Kernel and AOAI chat service using identity (no API key needed) ---
    kernel = Kernel()

    token_provider = build_token_provider()

    chat_service = AzureChatCompletion(
        service_id="azure-openai-chat",
        deployment_name=deployment,
        endpoint=endpoint,
        api_version=api_version,
        ad_token_provider=token_provider,  # identity-based auth (AAD)
    )

    kernel.add_service(chat_service)

    # --- Create a chat history with a system prompt describing the agent’s identity ---
    history = ChatHistory()
    history.add_message(
        ChatMessageContent(
            role=AuthorRole.SYSTEM,
            content=(
                "You are a helpful, concise assistant. "
                "Keep answers short but clear. If the user asks for code, provide runnable snippets."
            ),
        )
    )

    # --- Fixed simulated conversation inputs ---
    fake_user_inputs: List[str] = [
        "Hi there! Who are you?",
        "Summarize what we’ve talked about so far in one sentence.",
        "I’m planning a backyard pizza party. Any 3 quick topping combos?",
        "Great—now remind me of the second combo in 5 words or fewer.",
        "Thanks! Explain why chat history matters here."
    ]

    # --- Optional generation settings (tweak as desired) ---
    settings = AzureChatPromptExecutionSettings()

    print("=== Chat demo (Semantic Kernel + Azure OpenAI via AAD) ===")
    print(f"Endpoint:   {endpoint}")
    print(f"Deployment: {deployment}")
    print(f"API ver:    {api_version}\n")

    # --- Simulate the chat loop with history ---
    for i, user_input in enumerate(fake_user_inputs, start=1):
        print(f"User {i}: {user_input}")
        history.add_message(ChatMessageContent(role=AuthorRole.USER, content=user_input))

        # Ask AOAI for the next assistant turn, with full history included
        assistant_msg: ChatMessageContent = await chat_service.get_chat_message_content(
            chat_history=history,
            settings=settings,
            kernel=kernel,  # optional, but enables functions/plugins if you add them later
        )

        # Add assistant response to history and print
        history.add_message(assistant_msg)
        print(f"Assistant {i}: {assistant_msg.content}\n")

    # --- At the end, show the full conversation roles/contents (optional) ---
    print("=== Full conversation transcript ===")
    for msg in history.messages:
        role = "system" if msg.role == AuthorRole.SYSTEM else \
               "user" if msg.role == AuthorRole.USER else "assistant"
        # Some SK connectors may store content in msg.content; handle None safely
        content = (msg.content or "").strip()
        print(f"[{role}] {content}")

# %%

if __name__ == "__main__":
    print("Starting chat demo...")
    dotenv.load_dotenv()  # Load .env file if present
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
    print("Ending chat demo...")