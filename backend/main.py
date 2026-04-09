from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from routers import reels

app = FastAPI(title="ReelMind API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(reels.router, prefix="/reels")


@app.exception_handler(413)
async def request_entity_too_large(request: Request, exc: Exception):
    return JSONResponse(status_code=413, content={"detail": "File too large. Maximum size is 50MB."})


@app.get("/health")
async def health():
    return {"status": "ok"}
