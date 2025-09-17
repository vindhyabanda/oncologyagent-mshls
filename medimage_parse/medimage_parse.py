from azure.ai.ml import MLClient
from azure.identity import ChainedTokenCredential, AzureCliCredential, VisualStudioCodeCredential, DefaultAzureCredential
from azure.keyvault.secrets import SecretClient

import base64
import json
import urllib.request
import matplotlib.pyplot as plt
import nibabel as nib
import tempfile
import os
import dicom2nifti
import numpy as np
from pydash import result


def view_nifti_file(nifti_file_path):
    # Load the NIfTI file
    img = nib.load(nifti_file_path)
    data = img.get_fdata()  # float array
    print("Shape:", data.shape)

    # Pick slice indices (middle of each axis)
    z_slice = data.shape[2] // 2  # axial
    print(z_slice)
    x_slice = data.shape[0] // 2  # sagittal
    print(x_slice)
    y_slice = data.shape[1] // 2  # coronal
    print(y_slice)

    # Extract slices
    axial = data[:, :, z_slice] 
    sagittal = data[x_slice, :, :]
    coronal = data[:, y_slice, :]

    # Plot them
    fig, axes = plt.subplots(1, 3, figsize=(12, 4))

    axes[0].imshow(np.array(axial), cmap="gray")
    axes[0].set_title(f"Axial (z={z_slice})")
    axes[0].axis("off")

    axes[1].imshow(np.array(sagittal), cmap="gray")
    axes[1].set_title(f"Sagittal (x={x_slice})")
    axes[1].axis("off")

    axes[2].imshow(np.array(coronal), cmap="gray")
    axes[2].set_title(f"Coronal (y={y_slice})")
    axes[2].axis("off")

    plt.tight_layout()
    plt.show()


def convert_dicom_to_nifti(dicom_dir, output_dir, compression=True, reorient=True):
    # Convert DICOM directory to NIfTI file using dcm2niix
    dicom2nifti.convert_directory(
        dicom_directory=dicom_dir,   # folder with DICOMs
        output_folder=output_dir,    # where .nii.gz will be saved
        compression=compression,                          # save as .nii.gz
        reorient=reorient                              # standard orientation
    )


def decode_base64_to_nifti(base64_string: str):
    """
    Decode a Base64 string (optionally wrapped in JSON with key 'data')
    into a NumPy array from a NIfTI (.nii or .nii.gz) file.
    """
    # If it's JSON-wrapped, pull out the 'data' field; otherwise leave as-is
    try:
        maybe = json.loads(base64_string)
        if isinstance(maybe, dict) and "data" in maybe:
            base64_payload = maybe["data"]
        else:
            base64_payload = base64_string
    except (json.JSONDecodeError, TypeError):
        base64_payload = base64_string

    byte_data = base64.b64decode(base64_payload)

    tmp = tempfile.NamedTemporaryFile(suffix=".nii.gz", delete=False)
    tmp_name = tmp.name
    try:
        tmp.write(byte_data)
        tmp.flush()
        tmp.close()

        # Force non-mmap to avoid lazy reads from a soon-to-be-deleted file
        img = nib.load(tmp_name, mmap=False)
        data = img.get_fdata().copy()  # ensure array is fully in memory
        return data
    finally:
        try:
            os.unlink(tmp_name)
        except FileNotFoundError:
            print(f"Warning: temp file {tmp_name} already deleted")
            pass

def paginate_plot_segmentation_masks(segmentation_masks, per_page=16):
    """
    Plot slices from a 3D segmentation mask volume in pages.

    Args:
        segmentation_masks (np.ndarray): A 3D NumPy array (H, W, D).
        per_page (int): Number of slices per page (default=16).
    """
    # Collect slices with non-zero masks
    nonzero_slices = [i for i in range(segmentation_masks.shape[1])
                      if segmentation_masks[:, i, :].sum() > 0]

    total = len(nonzero_slices)
    pages = int(np.ceil(total / per_page))

    for p in range(pages):
        start = p * per_page
        end = min(start + per_page, total)
        current = nonzero_slices[start:end]

        cols = 2
        rows = int(np.ceil(len(current) / cols))
        plt.figure(figsize=(15, rows * 3))

        for idx, i in enumerate(current, start=1):
            plt.subplot(rows, cols, idx)
            plt.imshow(segmentation_masks[:, :, i], cmap='gray')
            plt.title(f"Slice {i}")
            plt.axis('off')

        plt.suptitle(f"Page {p+1}/{pages}", fontsize=16)
        plt.tight_layout()
        plt.show()

def nifti_to_bytes(image_path):
    with open(image_path, "rb") as image_file:
        base64_image = base64.b64encode(image_file.read()).decode('utf-8')
    return base64_image


def call_biomed_parse(base64_image,
                      prompt="lung tumor",
                      url = "https://hack-mip3d.westus2.inference.ml.azure.com/score",
                      api_key = None,   
                      ):
    
    # Call the BioMed Parse API to parse the medical image
    if not api_key:
        raise ValueError("API key is required to call the BioMed Parse API. Look in the Azure portal.")


    # Prepare data payload
    data = {
        "input_data": {
            "columns": [ "image", "text" ],
            "index": [ 0 ],
            "data": [
                [
                    base64_image,
                    prompt
                ]
            ]
        }
    }
    data_json = json.dumps(data)
    body = str.encode(data_json)

    headers = {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + api_key
    }

    req = urllib.request.Request(url, body, headers)

    return req

def get_segmentation_masks(req):
    response = urllib.request.urlopen(req)
    result = response.read()
    result_list = json.loads(result)
    return result_list[0]["nifti_file"]

def get_nonzero_slices(segmentation_masks, dimension=0):

    """
    Get indices of slices along a specified dimension that contain non-zero values.

    Args:
        segmentation_masks (np.ndarray): A 3D NumPy array (H, W, D).
        dimension (int): Dimension along which to check for non-zero slices (default=0).

    Returns:
        List[int]: Indices of slices with non-zero values.
    """
    nonzero_slices = [i for i in range(segmentation_masks.shape[dimension])
                      if segmentation_masks.take(i, axis=dimension).sum() > 0]
    return nonzero_slices


def main():
    # get api key from key vault
    # Prefer CLI, then VS Code, then the default chain as fallback
    credential = ChainedTokenCredential(
        AzureCliCredential(),
        VisualStudioCodeCredential(),
        DefaultAzureCredential(exclude_environment_credential=True, exclude_managed_identity_credential=True)
    )
    vault_url= "https://hack-2025-oncoagent-kv.vault.azure.net/"
    client = SecretClient(vault_url=vault_url, credential=credential)
    api_key = client.get_secret("MedImageKey").value


    # Convert DICOM to NIfTI
    dicom_dir = "path/to/dicom_directory"
    output_dir = "path/to/output_directory"
    convert_dicom_to_nifti(dicom_dir, output_dir)

    # Load and view a NIfTI file
    nifti_file_path = "path/to/your/file.nii.gz"
    view_nifti_file(nifti_file_path)

    # Call BioMed Parse API
    url = "https://hack-mip3d.westus2.inference.ml.azure.com/score"
    base64_image = nifti_to_bytes(nifti_file_path)
    req = call_biomed_parse(base64_image, prompt="lung tumor",url=url, api_key=api_key)
    segmentation_masks_base64 = get_segmentation_masks(req)
    segmentation_masks = decode_base64_to_nifti(segmentation_masks_base64) # 3D numpy array
    
    for dimension in range(3):
        nonzero_slices = get_nonzero_slices(segmentation_masks, dimension=dimension)
        print(f"Non-zero slices along dimension {dimension}: {nonzero_slices}")


    # Paginate and plot segmentation masks
    paginate_plot_segmentation_masks(segmentation_masks)

