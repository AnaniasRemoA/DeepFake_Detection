from fastapi import APIRouter, File, UploadFile, Depends, HTTPException
from sqlalchemy.orm import Session
import shutil
import os
import cv2
import numpy as np
from pydantic import BaseModel
import base64
import logging
import time
import yt_dlp
import uuid

from .. import models
from . import auth
from ..inference import DeepfakeInferencer, get_video_frames

router = APIRouter()

# --- Model Initialization ---
CHECKPOINT_PATHS = [] # e.g., ["path/to/your/model.pth"]
inferencer = DeepfakeInferencer(checkpoint_paths=CHECKPOINT_PATHS)

@router.post("/upload")
async def upload_video(
    file: UploadFile = File(...),
    db: Session = Depends(models.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    if file.content_type not in ["video/mp4", "video/quicktime", "video/x-msvideo"]:
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload .mp4, .mov, or .avi")

    temp_dir = "temp_videos"
    os.makedirs(temp_dir, exist_ok=True)
    file_path = os.path.join(temp_dir, file.filename)

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        start_time = time.time()
        frames = get_video_frames(video_path=file_path, num_frames=32)
        if not frames:
            raise HTTPException(status_code=500, detail="Could not process video file.")

        result = inferencer.predict_frames(frames)
        prediction = result["label"]
        confidence = result["confidence"]
        
        process_time = round(time.time() - start_time, 2)
        frames_count = len(frames)

        # Save to database mapped to current user
        db_prediction = models.Prediction(
            filename=file.filename,
            prediction=prediction,
            confidence=confidence,
            user_id=current_user.id,
            frames_analyzed=frames_count,
            process_time=process_time
        )
        db.add(db_prediction)
        db.commit()
        db.refresh(db_prediction)

        return {
            "prediction": prediction,
            "confidence": confidence,
            "frames_analyzed": frames_count,
            "filename": file.filename,
            "process_time": process_time
        }
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)

class YouTubePayload(BaseModel):
    url: str

@router.post("/youtube")
async def analyze_youtube(
    payload: YouTubePayload,
    db: Session = Depends(models.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    temp_dir = "temp_videos"
    os.makedirs(temp_dir, exist_ok=True)
    video_id = str(uuid.uuid4())
    file_path = os.path.join(temp_dir, f"{video_id}.mp4")

    ydl_opts = {
        'format': 'best',
        'outtmpl': file_path,
        'noplaylist': True,
        'quiet': True,
        'no_warnings': True,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info_dict = ydl.extract_info(payload.url, download=True)
            video_title = info_dict.get('title', 'Unknown YouTube Video')
            filename = f"YouTube: {video_title}"[:255] # Ensure it fits in DB
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to download YouTube video: {str(e)}")

    try:
        start_time = time.time()
        frames = get_video_frames(video_path=file_path, num_frames=32)
        if not frames:
            raise HTTPException(status_code=500, detail="Could not process downloaded video file.")

        result = inferencer.predict_frames(frames)
        prediction = result["label"]
        confidence = result["confidence"]

        process_time = round(time.time() - start_time, 2)
        frames_count = len(frames)

        # Save to database mapped to current user
        db_prediction = models.Prediction(
            filename=filename,
            prediction=prediction,
            confidence=confidence,
            user_id=current_user.id,
            frames_analyzed=frames_count,
            process_time=process_time
        )
        db.add(db_prediction)
        db.commit()
        db.refresh(db_prediction)

        return {
            "prediction": prediction,
            "confidence": confidence,
            "frames_analyzed": frames_count,
            "filename": filename,
            "process_time": process_time
        }
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)

class ImagePayload(BaseModel):
    image: str

class ImagesPayload(BaseModel):
    images: list[str]

@router.post("/analyse-frame")
async def analyse_frame(payload: ImagePayload):
    try:
        if "," in payload.image:
            header, encoded = payload.image.split(",", 1)
        else:
            encoded = payload.image

        image_data = base64.b64decode(encoded)
        np_arr = np.frombuffer(image_data, np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

        if frame is None:
            raise HTTPException(status_code=400, detail="Invalid image data provided.")

        result = inferencer.predict_frames([frame])

        return {
            "prediction": result["label"],
            "confidence": result["confidence"],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing image: {str(e)}")

@router.post("/analyse-frames")
async def analyse_frames(payload: ImagesPayload):
    try:
        frames = []
        for img in payload.images:
            if "," in img:
                header, encoded = img.split(",", 1)
            else:
                encoded = img

            image_data = base64.b64decode(encoded)
            np_arr = np.frombuffer(image_data, np.uint8)
            frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

            if frame is not None:
                frames.append(frame)

        if not frames:
            raise HTTPException(status_code=400, detail="Invalid image data provided.")

        result = inferencer.predict_frames(frames)

        return {
            "prediction": result["label"],
            "confidence": result["confidence"],
            "frames_analyzed": len(frames)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing images: {str(e)}")


@router.get("/history")
async def get_history(
    db: Session = Depends(models.get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    predictions = db.query(models.Prediction).filter(models.Prediction.user_id == current_user.id).order_by(models.Prediction.timestamp.desc()).all()
    return predictions
