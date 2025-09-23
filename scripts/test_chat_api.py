#!/usr/bin/env python3
"""
Test script to demonstrate the chat API endpoints.
This shows how to use the new chat and reset endpoints.
"""

import json
import time
import requests

# Configuration
BASE_URL = "http://localhost:8000"
CHAT_URL = f"{BASE_URL}/chat"
RESET_URL = f"{BASE_URL}/chat/reset"

def test_chat_endpoints():
    """Test the chat and reset endpoints."""
    print("=== Chat API Test ===\n")
    
    # Test 1: First chat message (will create new session)
    print("1. Sending first message...")
    response = requests.post(CHAT_URL, json={
        "message": "Hello! What can you help me with?"
    })
    
    if response.status_code == 200:
        data = response.json()
        session_id = data["session_id"]
        print(f"✓ Response: {data['response']}")
        print(f"✓ Session ID: {session_id}")
    else:
        print(f"✗ Error: {response.status_code} - {response.text}")
        return
    
    print()
    
    # Test 2: Continue conversation with same session
    print("2. Continuing conversation...")
    response = requests.post(CHAT_URL, json={
        "message": "What did I just ask you?",
        "session_id": session_id
    })
    
    if response.status_code == 200:
        data = response.json()
        print(f"✓ Response: {data['response']}")
        print(f"✓ Session maintained: {data['session_id'] == session_id}")
    else:
        print(f"✗ Error: {response.status_code} - {response.text}")
    
    print()
    
    # Test 3: Reset chat history
    print("3. Resetting chat history...")
    response = requests.post(RESET_URL, params={"session_id": session_id})
    
    if response.status_code == 200:
        data = response.json()
        print(f"✓ Reset message: {data['message']}")
    else:
        print(f"✗ Error: {response.status_code} - {response.text}")
    
    print()
    
    # Test 4: Start new conversation after reset
    print("4. Starting new conversation after reset...")
    response = requests.post(CHAT_URL, json={
        "message": "What did I ask you earlier?",
        "session_id": session_id
    })
    
    if response.status_code == 200:
        data = response.json()
        print(f"✓ Response: {data['response']}")
        print("✓ Should not remember previous conversation")
    else:
        print(f"✗ Error: {response.status_code} - {response.text}")


def test_health_endpoint():
    """Test the health endpoint to make sure server is running."""
    try:
        response = requests.get(f"{BASE_URL}/health")
        if response.status_code == 200:
            print("✓ Server is running and healthy")
            return True
        else:
            print(f"✗ Health check failed: {response.status_code}")
            return False
    except requests.exceptions.ConnectionError:
        print("✗ Cannot connect to server. Make sure the backend is running.")
        return False


if __name__ == "__main__":
    print("Testing OncoAgent Chat API...")
    print("Note: This requires the backend server to be running with Azure OpenAI credentials configured.\n")
    
    if test_health_endpoint():
        print()
        test_chat_endpoints()
    
    print("\n=== Test Complete ===")