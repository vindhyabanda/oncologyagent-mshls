import numpy as np
from skimage import transform
import pydicom
from io import BytesIO
from PIL import Image
import nibabel as nib
import SimpleITK as sitk
from skimage import measure

import os
import base64


"""
    This script contains utility functions for reading and processing different imaging modalities.
"""


CT_WINDOWS = {'abdomen': [-150, 250],
              'lung': [-1000, 1000],
              'pelvis': [-55, 200],
              'liver': [-25, 230],
              'colon': [-68, 187],
              'pancreas': [-100, 200]}

def process_intensity_image(image_data, is_CT, site=None):
    # process intensity-based image. If CT, apply site specific windowing
    
    # image_data: 2D numpy array of shape (H, W)
    
    # return: 3-channel numpy array of shape (H, W, 3) as model input
    
    if is_CT:
        # process image with windowing
        if site and site in CT_WINDOWS:
            window = CT_WINDOWS[site]
        else:
            raise ValueError(f'Please choose CT site from {CT_WINDOWS.keys()}')
        lower_bound, upper_bound = window
    else:
        # process image with intensity range 0.5-99.5 percentile
        lower_bound, upper_bound = np.percentile(
            image_data[image_data > 0], 0.5
        ), np.percentile(image_data[image_data > 0], 99.5)
        
    image_data_pre = np.clip(image_data, lower_bound, upper_bound)
    image_data_pre = (
        (image_data_pre - image_data_pre.min())
        / (image_data_pre.max() - image_data_pre.min())
        * 255.0
    )
    
    # pad to square with equal padding on both sides
    shape = image_data_pre.shape
    if shape[0] > shape[1]:
        pad = (shape[0]-shape[1])//2
        pad_width = ((0,0), (pad, pad))
    elif shape[0] < shape[1]:
        pad = (shape[1]-shape[0])//2
        pad_width = ((pad, pad), (0,0))
    else:
        pad_width = None
    
    if pad_width is not None:
        image_data_pre = np.pad(image_data_pre, pad_width, 'constant', constant_values=0)
        
    # resize image to 1024x1024
    image_size = 1024
    resize_image = transform.resize(image_data_pre, (image_size, image_size), order=3, 
                                    mode='constant', preserve_range=True, anti_aliasing=True)
    
    # convert to 3-channel image
    resize_image = np.stack([resize_image]*3, axis=-1)
        
    return resize_image.astype(np.uint8)



def read_dicom(image_path, is_CT, site=None):
    # read dicom file and return pixel data
    
    # dicom_file: str, path to dicom file
    # is_CT: bool, whether image is CT or not
    # site: str, one of CT_WINDOWS.keys()
    # return: 2D numpy array of shape (H, W)
    
    ds = pydicom.dcmread(image_path)
    image_array = ds.pixel_array * ds.RescaleSlope + ds.RescaleIntercept
    
    image_array = process_intensity_image(image_array, is_CT, site)
    # Step 1: Convert NumPy array to an image
    image = Image.fromarray(image_array)

    # Step 2: Save image to a BytesIO buffer
    buffer = BytesIO()
    image.save(buffer, format="PNG")  # or "JPEG", depending on your preference
    buffer.seek(0)
    
    return buffer


def read_nifti(image_path, is_CT, slice_idx, site=None, HW_index=(0, 1), channel_idx=None):
    # read nifti file and return pixel data
    
    # image_path: str, path to nifti file
    # is_CT: bool, whether image is CT or not
    # slice_idx: int, slice index to read
    # site: str, one of CT_WINDOWS.keys()
    # HW_index: tuple, index of height and width in the image shape
    # return: 2D numpy array of shape (H, W)
    
    
    nii = nib.load(image_path)
    image_array = nii.get_fdata()
    
    if HW_index != (0, 1):
        image_array = np.moveaxis(image_array, HW_index, (0, 1))
    
    # get slice
    if channel_idx is None:
        image_array = image_array[:, :, slice_idx]
    else:
        image_array = image_array[:, :, slice_idx, channel_idx]
        
    image_array = process_intensity_image(image_array, is_CT, site)
    # Step 1: Convert NumPy array to an image
    image = Image.fromarray(image_array)

    # Step 2: Save image to a BytesIO buffer
    buffer = BytesIO()
    image.save(buffer, format="PNG")  # or "JPEG", depending on your preference
    buffer.seek(0)
    
    return buffer


def read_rgb(image_path):
    # read RGB image and return resized pixel data
    
    # image_path: str, path to RGB image
    # return: BytesIO buffer
    
    # read image into numpy array
    image = Image.open(image_path)
    image = np.array(image)
    if len(image.shape) == 2:
        image = np.stack([image]*3, axis=-1)
    elif image.shape[2] == 4:
        image = image[:,:,:3]
    
    # pad to square with equal padding on both sides
    shape = image.shape
    if shape[0] > shape[1]:
        pad = (shape[0]-shape[1])//2
        pad_width = ((0,0), (pad, pad), (0,0))
    elif shape[0] < shape[1]:
        pad = (shape[1]-shape[0])//2
        pad_width = ((pad, pad), (0,0), (0,0))
    else:
        pad_width = None
        
    if pad_width is not None:
        image = np.pad(image, pad_width, 'constant', constant_values=0)
        
    # resize image to 1024x1024 for each channel
    image_size = 1024
    resize_image = np.zeros((image_size, image_size, 3), dtype=np.uint8)
    for i in range(3):
        resize_image[:,:,i] = transform.resize(image[:,:,i], (image_size, image_size), order=3, 
                                    mode='constant', preserve_range=True, anti_aliasing=True)
        
    # Step 1: Convert NumPy array to an image
    resize_image = Image.fromarray(resize_image)
    
    # Step 2: Save image to a BytesIO buffer
    buffer = BytesIO()
    resize_image.save(buffer, format="PNG")  # or "JPEG", depending on your preference
    buffer.seek(0)
    
    return buffer


def get_instances(mask):
    # get intances from binary mask
    seg = sitk.GetImageFromArray(mask)
    filled = sitk.BinaryFillhole(seg)
    d = sitk.SignedMaurerDistanceMap(filled, insideIsPositive=False, squaredDistance=False, useImageSpacing=False)

    ws = sitk.MorphologicalWatershed( d, markWatershedLine=False, level=1)
    ws = sitk.Mask( ws, sitk.Cast(seg, ws.GetPixelID()))
    ins_mask = sitk.GetArrayFromImage(ws)
    
    # filter out instances with small area outliers
    props = measure.regionprops_table(ins_mask, properties=('label', 'area'))
    mean_area = np.mean(props['area'])
    std_area = np.std(props['area'])
    
    threshold = mean_area - 2*std_area - 1
    ins_mask_filtered = ins_mask.copy()
    for i, area in zip(props['label'], props['area']):
        if area < threshold:
            ins_mask_filtered[ins_mask == i] = 0
            
    return ins_mask_filtered
    


    
def _pydicom_to_array(ds: pydicom.dataset.FileDataset) -> np.ndarray:
    """Return a 2D numpy array with rescale + inversion handled."""
    arr = ds.pixel_array.astype(np.float32)

    # VOI LUT / Rescale if present
    slope = float(getattr(ds, "RescaleSlope", 1.0))
    intercept = float(getattr(ds, "RescaleIntercept", 0.0))
    arr = arr * slope + intercept

    # Handle MONOCHROME1 (invert)
    photometric = getattr(ds, "PhotometricInterpretation", "").upper()
    if photometric == "MONOCHROME1":
        # invert: display intent is inverse of stored values
        arr = np.max(arr) - arr

    return arr

def dicom_file_to_png_base64(path: str, is_CT=True, site="pancreas") -> str:
    """
    Single-file DICOM (.dcm or multi-frame) -> PNG (1024x1024, 3ch) base64 string.
    If multi-frame, take the middle frame.
    """
    ds = pydicom.dcmread(path)
    arr = _pydicom_to_array(ds)

    # Multi-frame? Pick a frame index
    if hasattr(ds, "NumberOfFrames") and int(ds.NumberOfFrames) > 1:
        # arr is (frames, rows, cols) for many datasets; if not, reshape
        if arr.ndim == 3:
            frame_idx = arr.shape[0] // 2
            arr = arr[frame_idx]
        else:
            # fallback: leave as is if already 2D
            pass

    # Your pipeline expects a 3-channel, 1024x1024 PNG via process_intensity_image
    from PIL import Image
    img3 = process_intensity_image(arr, is_CT=is_CT, site=site)   # (H,W,3) uint8
    buf = BytesIO()
    Image.fromarray(img3).save(buf, format="PNG")
    buf.seek(0)
    return base64.b64encode(buf.getvalue()).decode("utf-8")

def dicom_series_to_png_base64(series_dir: str, is_CT=True, site="pancreas", slice_policy="middle") -> str:
    """
    DICOM series folder -> read as volume -> choose one slice -> PNG base64.
    slice_policy: "middle" or an int index.
    """
    reader = sitk.ImageSeriesReader()
    files = reader.GetGDCMSeriesFileNames(series_dir)
    if not files:
        raise FileNotFoundError(f"No DICOM series found in: {series_dir}")
    reader.SetFileNames(files)
    vol = reader.Execute()  # SimpleITK image (z,y,x) spacing-aware
    vol_np = sitk.GetArrayFromImage(vol)  # (slices, H, W)

    if isinstance(slice_policy, int):
        z = max(0, min(slice_policy, vol_np.shape[0]-1))
    else:
        z = vol_np.shape[0] // 2

    arr = vol_np[z].astype(np.float32)

    # If the series has rescale tags, SimpleITK usually applies them.
    # If not, you can still window with your helper:
    from PIL import Image
    img3 = process_intensity_image(arr, is_CT=is_CT, site=site)
    buf = BytesIO()
    Image.fromarray(img3).save(buf, format="PNG")
    buf.seek(0)
    return base64.b64encode(buf.getvalue()).decode("utf-8")
    