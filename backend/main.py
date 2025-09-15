from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import time

app = FastAPI(title="OncoAgent API", version="1.0.0")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://frontend:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class QuestionRequest(BaseModel):
    question: str


class QuestionResponse(BaseModel):
    answer: str
    timestamp: str


@app.get("/")
async def root():
    return {"message": "OncoAgent API is running"}


@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": time.strftime("%Y-%m-%d %H:%M:%S")}


@app.post("/ask", response_model=QuestionResponse)
async def ask_question(request: QuestionRequest):
    """
    Endpoint to ask a question to the LLM.
    For now, returns a fixed response.
    """
    # Simulate some processing time
    time.sleep(0.5)

    # Return a fixed response for now
    fixed_response = f"Thank you for your question: '{request.question}'. This is a placeholder response from the OncoAgent API. In the future, this will be connected to an actual LLM to provide meaningful oncology-related answers."

    return QuestionResponse(
        answer=fixed_response, timestamp=time.strftime("%Y-%m-%d %H:%M:%S")
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
