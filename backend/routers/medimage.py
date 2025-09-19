import subprocess
import sys
import os
from pathlib import Path
from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
import asyncio
import logging

router = APIRouter()

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@router.post("/process-dicom")
async def process_dicom_files():
    """
    Trigger the medimage_parse script to process DICOM files from frontend/DICOM files
    """
    try:
        logger.info("Starting DICOM processing...")
        
        # Path to the medimage_parse script
        script_path = Path(__file__).parent.parent.parent / "medimage_parse" / "medimage_parse.py"
        
        if not script_path.exists():
            raise HTTPException(
                status_code=404, 
                detail=f"medimage_parse.py not found at {script_path}"
            )
        
        # Change to the medimage_parse directory
        working_dir = script_path.parent
        
        # Command to run the processing function
        cmd = [
            sys.executable, 
            str(script_path),
            "--process-frontend"  # We'll add this flag to the script
        ]
        
        logger.info(f"Running command: {' '.join(cmd)}")
        logger.info(f"Working directory: {working_dir}")
        
        # Run the subprocess
        process = await asyncio.create_subprocess_exec(
            *cmd,
            cwd=str(working_dir),
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        
        stdout, stderr = await process.communicate()
        
        # Decode output
        stdout_text = stdout.decode('utf-8') if stdout else ""
        stderr_text = stderr.decode('utf-8') if stderr else ""
        
        logger.info(f"Process exit code: {process.returncode}")
        logger.info(f"STDOUT: {stdout_text}")
        if stderr_text:
            logger.warning(f"STDERR: {stderr_text}")
        
        if process.returncode == 0:
            return JSONResponse(
                status_code=200,
                content={
                    "success": True,
                    "message": "DICOM processing completed successfully",
                    "output": stdout_text,
                    "details": "Segmentation overlays have been generated"
                }
            )
        else:
            raise HTTPException(
                status_code=500,
                detail={
                    "success": False,
                    "message": "DICOM processing failed",
                    "error": stderr_text,
                    "output": stdout_text,
                    "exit_code": process.returncode
                }
            )
            
    except Exception as e:
        logger.error(f"Error processing DICOM files: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail={
                "success": False,
                "message": "Failed to process DICOM files",
                "error": str(e)
            }
        )

@router.get("/processing-status")
async def get_processing_status():
    """
    Check if there are any available processed series
    """
    try:
        # Check if examples directory exists and has processed data
        examples_path = Path(__file__).parent.parent.parent / "medimage_parse" / "examples"
        
        if not examples_path.exists():
            return {
                "has_processed_data": False,
                "series_count": 0,
                "series": []
            }
        
        # Count directories with metrics.json (indicating processed series)
        processed_series = []
        for item in examples_path.iterdir():
            if item.is_dir():
                metrics_path = item / "metrics.json"
                if metrics_path.exists():
                    processed_series.append(item.name)
        
        return {
            "has_processed_data": len(processed_series) > 0,
            "series_count": len(processed_series),
            "series": processed_series
        }
        
    except Exception as e:
        logger.error(f"Error checking processing status: {str(e)}")
        return {
            "has_processed_data": False,
            "series_count": 0,
            "series": [],
            "error": str(e)
        }