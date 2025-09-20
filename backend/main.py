from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import time
import uuid
from typing import Dict, Optional, Any
import dotenv
import logging
import os

# Configure logging
logging.basicConfig(
    level=logging.DEBUG,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[logging.StreamHandler()],
)
logger = logging.getLogger(__name__)

# Load environment variables from .env file
dotenv.load_dotenv()
logger.info("Environment variables loaded from .env file")

# Log environment variable status (without values for security)
required_env_vars = [
    "AZURE_OPENAI_ENDPOINT",
    "AZURE_OPENAI_CHAT_DEPLOYMENT",
    "AZURE_OPENAI_API_VERSION",
]
for var in required_env_vars:
    value = os.getenv(var)
    logger.info(f"Environment variable {var}: {'present' if value else 'missing'}")

app = FastAPI(title="OncoAgent API", version="1.0.0")
logger.info("FastAPI app initialized")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://frontend:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
logger.info("CORS middleware configured")

# In-memory session storage for chat histories
# In production, you might want to use Redis or a database
chat_sessions: Dict[str, Any] = {}
logger.info("Chat sessions storage initialized")

# Lazy import chat service to avoid initialization issues
chat_service = None
logger.info("Chat service placeholder initialized")


class QuestionRequest(BaseModel):
    question: str


class QuestionResponse(BaseModel):
    answer: str
    timestamp: str


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    patient_id: Optional[str] = None


class ChatResponse(BaseModel):
    response: str
    session_id: str
    timestamp: str


class ResetResponse(BaseModel):
    message: str
    session_id: str
    timestamp: str


@app.get("/")
async def root():
    logger.info("Root endpoint accessed")
    return {"message": "OncoAgent API is running"}


@app.get("/health")
async def health_check():
    logger.info("Health check endpoint accessed")
    return {"status": "healthy", "timestamp": time.strftime("%Y-%m-%d %H:%M:%S")}


@app.post("/ask", response_model=QuestionResponse)
async def ask_question(request: QuestionRequest):
    """
    Endpoint to ask a question to the LLM.
    For now, returns a fixed response.
    """
    logger.info(f"Ask endpoint accessed with question: {request.question}")
    # Simulate some processing time
    time.sleep(0.5)

    # Return a fixed response for now
    fixed_response = f"Thank you for your question: '{request.question}'. This is a placeholder response from the OncoAgent API. In the future, this will be connected to an actual LLM to provide meaningful oncology-related answers."

    logger.info("Ask endpoint returning fixed response")
    return QuestionResponse(
        answer=fixed_response, timestamp=time.strftime("%Y-%m-%d %H:%M:%S")
    )


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Chat endpoint that maintains conversation history per session.
    """
    global chat_service

    logger.info(
        f"Chat endpoint accessed with message: {request.message}, session_id: {request.session_id}, patient_id: {request.patient_id}"
    )

    try:
        # Lazy import and initialize chat service
        if chat_service is None:
            logger.info("Initializing chat service...")
            try:
                from chat_service import chat_service as cs

                logger.info("Chat service module imported successfully")
                chat_service = cs
                logger.info("Starting chat service initialization...")
                await chat_service.initialize()
                logger.info("Chat service initialized successfully")
            except Exception as init_error:
                logger.error(
                    f"Chat service initialization failed: {str(init_error)}",
                    exc_info=True,
                )
                raise HTTPException(
                    status_code=503,
                    detail=f"Chat service initialization failed: {str(init_error)}. Please check Azure OpenAI configuration.",
                )

        # Generate or use provided session ID
        session_id = request.session_id or str(uuid.uuid4())
        logger.info(f"Using session_id: {session_id}")

        # Get or create chat history for this session
        if session_id not in chat_sessions:
            logger.info(f"Creating new chat history for session: {session_id}")
            chat_sessions[session_id] = chat_service.create_new_chat_history(
                request.patient_id
            )
        else:
            logger.info(f"Using existing chat history for session: {session_id}")

        chat_history = chat_sessions[session_id]

        # Send message and get response
        logger.info("Sending message to chat service...")
        response = await chat_service.send_message(request.message, chat_history)
        logger.info(f"Received response from chat service: {response[:100]}...")

        return ChatResponse(
            response=response,
            session_id=session_id,
            timestamp=time.strftime("%Y-%m-%d %H:%M:%S"),
        )

    except HTTPException:
        # Re-raise HTTP exceptions
        logger.error("HTTPException in chat endpoint", exc_info=True)
        raise
    except Exception as e:
        logger.error(f"Unexpected error in chat endpoint: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Chat error: {str(e)}")


@app.post("/chat/reset", response_model=ResetResponse)
async def reset_chat(session_id: Optional[str] = None):
    """
    Reset chat history for a specific session or all sessions.
    """
    try:
        if session_id:
            # Reset specific session
            if session_id in chat_sessions:
                del chat_sessions[session_id]
                message = f"Chat history cleared for session {session_id}"
            else:
                message = f"No chat history found for session {session_id}"
        else:
            # Reset all sessions
            chat_sessions.clear()
            session_id = "all"
            message = "All chat histories cleared"

        return ResetResponse(
            message=message,
            session_id=session_id,
            timestamp=time.strftime("%Y-%m-%d %H:%M:%S"),
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Reset error: {str(e)}")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
