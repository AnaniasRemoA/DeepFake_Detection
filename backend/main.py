from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .routes import auth, video
from .models import Base, engine

Base.metadata.create_all(bind=engine)

app = FastAPI()

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_origin_regex=r"chrome-extension://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(video.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to the Deepfake Detection API"}
