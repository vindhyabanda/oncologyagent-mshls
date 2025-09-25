from azure.ai.ml import MLClient
from azure.identity import (
    ChainedTokenCredential,
    AzureCliCredential,
    VisualStudioCodeCredential,
    DefaultAzureCredential,
)
from azure.keyvault.secrets import SecretClient

from pathlib import Path
import pickle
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
from scipy import ndimage as ndi
from matplotlib import cm

# Get API key from Key Vault - moved to top level
# credential = ChainedTokenCredential(
#     AzureCliCredential(),
#     VisualStudioCodeCredential(),
#     DefaultAzureCredential(
#         exclude_environment_credential=True, exclude_managed_identity_credential=True
#     ),
# )
credential = DefaultAzureCredential(exclude_environment_credential=True)
vault_url = "https://hack-2025-oncoagent-kv.vault.azure.net/"
client = SecretClient(vault_url=vault_url, credential=credential)
api_key = client.get_secret("MedImageKey").value

HOME = str(Path.home())
DATA_ROOT_DIR = Path(HOME) / "data"
PROTEGE_DATA_DIR = (
    DATA_ROOT_DIR
    / "rwesdataforge"
    / "protege"
    / "2025-06-04-clinical_cohort_incremental_v2"
    / "Protege"
)
IMAGING_DATA_DIR = PROTEGE_DATA_DIR / "dicom" / "extracted"
OUT_DIR = DATA_ROOT_DIR / "hack2025oncoagent" / "protege" / "imaging_output"


def load_nifti_file(nifti_file_path):
    # Load the NIfTI file
    img = nib.load(nifti_file_path)
    data = img.get_fdata()  # float array
    print("Shape:", data.shape)
    return data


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
    """
    Convert DICOM directory to NIfTI file using dcm2niix.
    Returns the path to the created NIfTI file for UX integration.
    """
    # Ensure output directory exists
    os.makedirs(output_dir, exist_ok=True)

    # Get list of files before conversion
    files_before = set(os.listdir(output_dir)) if os.path.exists(output_dir) else set()

    # Convert DICOM directory to NIfTI file using dcm2niix
    dicom2nifti.convert_directory(
        dicom_directory=dicom_dir,  # folder with DICOMs
        output_folder=output_dir,  # where .nii.gz will be saved
        compression=compression,  # save as .nii.gz
        reorient=reorient,  # standard orientation
    )

    # Get list of files after conversion
    files_after = set(os.listdir(output_dir)) if os.path.exists(output_dir) else set()

    # Find newly created files
    new_files = files_after - files_before
    nifti_files = [f for f in new_files if f.lower().endswith((".nii", ".nii.gz"))]

    if nifti_files:
        # Return the first (and usually only) NIfTI file created
        nifti_path = os.path.join(output_dir, nifti_files[0])
        return os.path.abspath(nifti_path)
    else:
        # If no new NIfTI files found, try to find any NIfTI files in the output directory
        all_files = os.listdir(output_dir) if os.path.exists(output_dir) else []
        existing_nifti = [
            f for f in all_files if f.lower().endswith((".nii", ".nii.gz"))
        ]
        if existing_nifti:
            nifti_path = os.path.join(output_dir, existing_nifti[0])
            return os.path.abspath(nifti_path)

        return None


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
    nonzero_slices = [
        i
        for i in range(segmentation_masks.shape[1])
        if segmentation_masks[:, i, :].sum() > 0
    ]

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
            plt.imshow(segmentation_masks[:, :, i], cmap="gray")
            plt.title(f"Slice {i}")
            plt.axis("off")

        plt.suptitle(f"Page {p+1}/{pages}", fontsize=16)
        plt.tight_layout()
        plt.show()


def nifti_to_bytes(image_path):
    with open(image_path, "rb") as image_file:
        base64_image = base64.b64encode(image_file.read()).decode("utf-8")
    return base64_image


def call_biomed_parse(
    base64_image,
    prompt="lung tumor",
    url="https://hack-mip3d.westus2.inference.ml.azure.com/score",
    api_key=None,
):

    # Call the BioMed Parse API to parse the medical image
    if not api_key:
        raise ValueError(
            "API key is required to call the BioMed Parse API. Look in the Azure portal."
        )

    # Prepare data payload
    data = {
        "input_data": {
            "columns": ["image", "text"],
            "index": [0],
            "data": [[base64_image, prompt]],
        }
    }
    data_json = json.dumps(data)
    body = str.encode(data_json)

    headers = {"Content-Type": "application/json", "Authorization": "Bearer " + api_key}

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
    nonzero_slices = [
        i
        for i in range(segmentation_masks.shape[dimension])
        if segmentation_masks.take(i, axis=dimension).sum() > 0
    ]
    return nonzero_slices


def overlay_slice(ct, seg, k, dx, dy, out_path, label=None, title_extra=""):
    # get axial of ct

    """Save an overlay image for slice k."""
    if label is None:
        mask = seg[:, :, k] != 0
        label_text = "all labels"
    else:
        mask = seg[:, :, k] == label
        label_text = f"label {label}"

    ct_slice = ct[:, :, k]
    assert ct_slice.ndim == 2
    print(ct_slice.shape)
    print(mask.shape)
    assert mask.shape == ct_slice.shape, "CT and segmentation slice shapes do not match"

    ax = plt.axes([0, 0, 1, 1])  # no margins
    ax.imshow(ct_slice, cmap="gray", interpolation="nearest")
    # Semi-transparent overlay
    ax.imshow(
        np.ma.masked_where(~mask, mask),
        cmap=cm.autumn,
        alpha=0.35,
        interpolation="nearest",
    )
    # Contour for crisp edges
    try:
        ax.contour(mask.astype(float), levels=[0.5], linewidths=0.8)
    except Exception:
        pass
    ax.set_axis_off()
    plt.savefig(out_path, bbox_inches="tight", pad_inches=0)
    plt.close()
    return label_text


def overlay_slice_not_squashed(
    ct, seg, k, dx, dy, out_path, label=None, title_extra="", base_long_side_in=6.0
):
    """
    Save an overlay image for axial slice k with correct physical aspect.
    - Uses mm coordinates via `extent` and sets aspect='equal' to avoid squashing.
    - Robustly windows CT for display using percentiles.
    - Overlays either all non-zero labels or a specific label.
    """
    # Build mask from label selection
    if label is None:
        mask = seg[:, :, k] != 0
        label_text = "all labels"
    else:
        mask = seg[:, :, k] == label
        label_text = f"label {label}"

    ct_slice = ct[:, :, k]
    assert ct_slice.ndim == 2, "Expected a 2D axial slice."
    assert mask.shape == ct_slice.shape, "CT and segmentation slice shapes do not match"

    H, W = ct_slice.shape
    # Physical size (mm)
    phys_w = W * dx
    phys_h = H * dy
    extent = (0, phys_w, 0, phys_h)  # x_min, x_max, y_min, y_max in mm

    # Figure size that preserves physical aspect
    long_side_mm = max(phys_w, phys_h)
    scale = base_long_side_in / max(long_side_mm, 1e-6)
    figsize = (phys_w * scale, phys_h * scale)

    # Robust window for CT display
    vmin, vmax = np.percentile(ct_slice, (0.5, 99.5))
    ct_disp = np.clip((ct_slice - vmin) / (vmax - vmin + 1e-6), 0, 1)

    # Create figure/axes without margins
    fig = plt.figure(figsize=figsize, dpi=150)
    ax = plt.axes([0, 0, 1, 1])

    # Base CT in mm coords
    ax.imshow(
        ct_disp, cmap="gray", extent=extent, origin="lower", interpolation="nearest"
    )

    # Semi-transparent mask overlay in mm coords
    ax.imshow(
        np.ma.masked_where(~mask, mask),
        cmap=cm.autumn,
        alpha=0.35,
        extent=extent,
        origin="lower",
        interpolation="nearest",
    )

    # Contour (computed in data coords but drawn in mm via extent/origin)
    try:
        # Build mm grids so contour aligns perfectly in physical space
        yy = np.linspace(0, phys_h, H, endpoint=False) + dy * 0.5
        xx = np.linspace(0, phys_w, W, endpoint=False) + dx * 0.5
        X, Y = np.meshgrid(xx, yy)
        ax.contour(X, Y, mask.astype(float), levels=[0.5], linewidths=0.8)
    except Exception:
        pass

    # Optional title
    if title_extra:
        ax.set_title(title_extra, fontsize=10, pad=4)

    ax.set_axis_off()
    ax.set_aspect("equal")  # <- prevents squashing

    plt.savefig(out_path, bbox_inches="tight", pad_inches=0)
    plt.close(fig)
    return label_text


def compute_largest_slice_contiguous(
    seg: np.ndarray,
    dx: float,
    dy: float,
    label: float | int | None = None,
    connectivity2d: int = 2,
    restrict_to_largest_3d: bool = False,
):
    """
    Find the axial slice whose *largest contiguous* 2D region (in that slice)
    has the maximum area across the volume.

    Args:
        seg: 3D segmentation volume.
        dx, dy: in-plane voxel sizes (mm).
        label: if provided, only consider this label; otherwise any non-zero.
        connectivity2d: 1 = 4-connected, 2 = 8-connected (default).
        restrict_to_largest_3d:
            If True, first find the single largest 3D connected component
            in the whole volume and only consider voxels from that component.

    Returns:
        k_max: int, slice index (axial, along last axis)
        per_slice_max_area_mm2: (D,) array of max contiguous areas (mm^2) per slice
        best_slice_component_mask: (H, W) bool mask of the *winning* component on slice k_max
    """
    if seg.ndim != 3:
        raise ValueError("Expected a 3D segmentation volume.")

    # Select label(s)
    mask = (seg != 0) if label is None else (seg == label)
    if not mask.any():
        raise ValueError("No foreground voxels found for the given label criterion.")

    # Optionally restrict to the single largest 3D component first
    if restrict_to_largest_3d:
        struct3 = ndi.generate_binary_structure(rank=3, connectivity=2)  # 26-connected
        lab3, n3 = ndi.label(mask, structure=struct3)
        if n3 == 0:
            raise ValueError("No connected components found in 3D.")
        counts3 = np.bincount(lab3.ravel())
        counts3[0] = 0
        largest_lbl3 = counts3.argmax()
        mask = lab3 == largest_lbl3

    # For each axial slice, find the largest contiguous 2D component area
    H, W, D = mask.shape
    per_slice_max_area_mm2 = np.zeros(D, dtype=float)
    k_max = 0
    best_area = -1.0
    best_mask2d = np.zeros((H, W), dtype=bool)

    struct2 = ndi.generate_binary_structure(
        rank=2, connectivity=connectivity2d
    )  # 8-connected by default

    for k in range(D):
        m2d = mask[:, :, k]
        if not m2d.any():
            per_slice_max_area_mm2[k] = 0.0
            continue

        lab2d, n2d = ndi.label(m2d, structure=struct2)
        if n2d == 0:
            per_slice_max_area_mm2[k] = 0.0
            continue

        counts2d = np.bincount(lab2d.ravel())
        counts2d[0] = 0
        largest_lbl2d = counts2d.argmax()
        largest_count = counts2d[largest_lbl2d]
        area_mm2 = largest_count * (dx * dy)
        per_slice_max_area_mm2[k] = area_mm2

        if area_mm2 > best_area:
            best_area = area_mm2
            k_max = k
            best_mask2d = lab2d == largest_lbl2d

    return int(k_max), per_slice_max_area_mm2, best_mask2d


def save_segmentation_as_nifti(
    seg: np.ndarray, nifti_file_path, out_path: str, label_dtype=np.uint8
) -> str:
    seg_to_save = seg.astype(label_dtype, copy=False)
    ref_img = nib.load(nifti_file_path)
    hdr = ref_img.header.copy()
    zooms = ref_img.header.get_zooms()
    if len(zooms) < 3:
        raise ValueError("Reference image missing 3D zooms.")
    hdr.set_zooms(zooms[:3] + ())
    out_img = nib.Nifti1Image(seg_to_save, affine=ref_img.affine, header=hdr)
    nib.save(out_img, out_path)
    return out_path


def largest_inplane_dims_on_slice(mask2d: np.ndarray, dx: float, dy: float):
    """
    Axis-aligned extent of the foreground on a 2D slice.
    Returns (short_mm, long_mm).
    """
    if not mask2d.any():
        return 0.0, 0.0
    ys, xs = np.where(mask2d)
    width_mm = (xs.max() - xs.min() + 1) * dx
    height_mm = (ys.max() - ys.min() + 1) * dy
    a, b = sorted((width_mm, height_mm))
    return a, b


def compute_volume_cm3(
    seg: np.ndarray, dx: float, dy: float, dz: float, label=None
) -> float:
    """
    Volume in cm^3 for either the entire nonzero mask or a specific label.
    """
    voxels = int((seg != 0).sum()) if label is None else int((seg == label).sum())
    vol_mm3 = voxels * dx * dy * dz
    return vol_mm3 / 1000.0


def process_patient_dicom(patient_id, base_dicom_dir, series_id, base_output_dir):
    """
    Process all DICOM series for a single patient and convert to NIfTI files.
    Optimized for faster processing.

    Args:
        patient_id: Patient identifier (e.g., 'pat40121', 'pat41377')
        base_dicom_dir: Base directory containing patient DICOM folders
        base_output_dir: Base directory for NIfTI output

    Returns:
        List of dictionaries containing series info and NIfTI paths
    """
    patient_dicom_dir = os.path.join(base_dicom_dir, patient_id, series_id, "CT")
    patient_output_dir = os.path.join(base_output_dir, patient_id)

    processed_series = []

    if not os.path.exists(patient_dicom_dir):
        print(f"ERROR: Patient DICOM directory does not exist: {patient_dicom_dir}")
        return processed_series

    # Get all scan directories for this patient
    try:
        series_dirs = [
            d
            for d in os.listdir(patient_dicom_dir)
            if os.path.isdir(os.path.join(patient_dicom_dir, d))
        ]
    except Exception as e:
        print(f"ERROR: Could not list series directories: {e}")
        return processed_series

    print(f"Processing patient {patient_id}: Found {len(series_dirs)} series")

    # Process only the first few series to avoid timeout (can process more later)
    max_series = 3  # Limit to 3 series for faster processing
    series_to_process = series_dirs[:max_series]

    if len(series_dirs) > max_series:
        print(
            f"  Note: Processing first {max_series} series of {len(series_dirs)} total (to avoid timeout)"
        )

    for series in series_to_process:
        series_dicom_dir = os.path.join(patient_dicom_dir, series)
        series_output_dir = os.path.join(patient_output_dir, f"series_{series}")

        try:
            # Check for DICOM files in this series
            dicom_files = [
                f
                for f in os.listdir(series_dicom_dir)
                if f.lower().endswith((".dcm", ".dicom"))
            ]

            if len(dicom_files) == 0:
                print(f"  Skipping series {series}: No DICOM files found")
                continue

            if len(dicom_files) < 3:
                print(
                    f"  Skipping series {series}: Only {len(dicom_files)} DICOM files (need at least 3)"
                )
                continue

            print(
                f"  Processing series {series} with {len(dicom_files)} DICOM files..."
            )

            # Check if NIfTI already exists
            if os.path.exists(series_output_dir):
                existing_nifti = [
                    f
                    for f in os.listdir(series_output_dir)
                    if f.lower().endswith((".nii", ".nii.gz"))
                ]
                if existing_nifti:
                    nifti_path = os.path.join(series_output_dir, existing_nifti[0])
                    print(f"    NIfTI already exists: {existing_nifti[0]}")
                    processed_series.append(
                        {
                            "patient_id": patient_id,
                            "series_id": series,
                            "series_dicom_dir": series_dicom_dir,
                            "nifti_path": os.path.abspath(nifti_path),
                            "dicom_file_count": len(dicom_files),
                            "status": "existing",
                        }
                    )
                    continue

            # Convert DICOM to NIfTI
            nifti_path = convert_dicom_to_nifti(series_dicom_dir, series_output_dir)
            if nifti_path:
                processed_series.append(
                    {
                        "patient_id": patient_id,
                        "series_id": series,
                        "series_dicom_dir": series_dicom_dir,
                        "nifti_path": nifti_path,
                        "dicom_file_count": len(dicom_files),
                        "status": "converted",
                    }
                )
                print(
                    f"    Successfully converted series {series} -> {os.path.basename(nifti_path)}"
                )
            else:
                print(
                    f"    Conversion completed for series {series} but no NIfTI file found"
                )

        except Exception as e:
            print(f"    Error processing series {series}: {e}")
            # Continue with next series instead of failing completely
            continue

    return processed_series


def generate_ai_segmentation(nifti_path, patient_id, series_id, prompt="lung tumor"):
    """
    Generate AI segmentation overlay for a NIfTI file using BioMed Parse API.

    Args:
        nifti_path: Path to the NIfTI file
        patient_id: Patient identifier
        series_id: Series identifier
        prompt: AI analysis prompt

    Returns:
        Dictionary containing segmentation results and metrics
    """
    try:
        print(f"  Generating AI segmentation for {patient_id} series {series_id}...")

        # Call BioMed Parse API
        url = "https://hack-mip3d.westus2.inference.ml.azure.com/score"
        base64_image = nifti_to_bytes(nifti_path)
        req = call_biomed_parse(base64_image, prompt=prompt, url=url, api_key=api_key)
        segmentation_masks_base64 = get_segmentation_masks(req)
        segmentation_masks = decode_base64_to_nifti(segmentation_masks_base64)
        segmentation_masks = segmentation_masks.transpose(1, 2, 0)

        # Load original CT data
        ct_img = nib.load(nifti_path)
        ct_arr = ct_img.get_fdata()
        dx, dy, dz = ct_img.header.get_zooms()[:3]

        # Create output directory for this patient's overlays
        overlay_output_dir = os.path.join(os.path.dirname(nifti_path), "overlays")
        os.makedirs(overlay_output_dir, exist_ok=True)

        # Save segmentation as NIfTI
        seg_nii_path = os.path.join(
            overlay_output_dir, f"{patient_id}_series_{series_id}_segmentation.nii.gz"
        )
        save_segmentation_as_nifti(segmentation_masks, nifti_path, seg_nii_path)

        # Compute metrics
        LABEL_OF_INTEREST = 1  # For lung tumors

        # Find best slice with largest tumor cross-section
        k_max, per_slice_area_mm2, best_mask2d = compute_largest_slice_contiguous(
            segmentation_masks,
            dx,
            dy,
            label=LABEL_OF_INTEREST,
            restrict_to_largest_3d=True,
        )

        # Compute tumor dimensions and volume
        dim_short_mm, dim_long_mm = largest_inplane_dims_on_slice(best_mask2d, dx, dy)
        dim_short_cm = dim_short_mm / 10.0
        dim_long_cm = dim_long_mm / 10.0
        volume_cm3 = compute_volume_cm3(
            segmentation_masks, dx, dy, dz, label=LABEL_OF_INTEREST
        )

        # Generate overlay PNG
        overlay_png_path = os.path.join(
            overlay_output_dir, f"{patient_id}_series_{series_id}_overlay.png"
        )
        overlay_slice_not_squashed(
            ct_arr,
            segmentation_masks,
            k=k_max,
            dx=dx,
            dy=dy,
            out_path=overlay_png_path,
            label=LABEL_OF_INTEREST,
            title_extra=f"Patient {patient_id} - Series {series_id} - Lung Tumor Segmentation",
        )

        # Create metrics dictionary
        metrics = {
            "patient_id": patient_id,
            "series_id": series_id,
            "segmentation_nifti": os.path.abspath(seg_nii_path),
            "overlay_png": os.path.abspath(overlay_png_path),
            "volume_cm3": float(round(volume_cm3, 2)),
            "largest_slice_index": int(k_max),
            "largest_inplane_dimensions_cm": [
                float(round(dim_short_cm, 2)),
                float(round(dim_long_cm, 2)),
            ],
            "voxel_spacing_mm": {
                "dx": float(dx),
                "dy": float(dy),
                "dz": float(dz),
            },
            "label_of_interest": int(LABEL_OF_INTEREST),
            "prompt_used": prompt,
        }

        # Save metrics
        metrics_path = os.path.join(
            overlay_output_dir, f"{patient_id}_series_{series_id}_metrics.json"
        )
        with open(metrics_path, "w") as f:
            json.dump(metrics, f, indent=2)

        print(f"    AI segmentation completed: Volume = {volume_cm3:.2f} cm³")
        return metrics

    except Exception as e:
        print(f"    Error generating AI segmentation: {e}")
        return None


def process_all_patients(patient_ids=None):
    """
    Process multiple patients: convert DICOM to NIfTI and generate AI overlays.

    Args:
        patient_ids: List of patient IDs to process. If None, processes all available patients.

    Returns:
        Dictionary containing results for all patients
    """
    if patient_ids is None:
        # Auto-detect patients from DICOM directory
        base_dicom_dir = IMAGING_DATA_DIR
        if os.path.exists(base_dicom_dir):
            patient_ids = [
                d
                for d in os.listdir(base_dicom_dir)
                if os.path.isdir(os.path.join(base_dicom_dir, d))
            ]
        else:
            print(f"DICOM directory not found: {base_dicom_dir}")
            return {}

    all_results = {}

    for patient_id, series_id in patient_ids:
        print(f"\n=== Processing Patient {patient_id} ===")

        patient_dicom_dir = IMAGING_DATA_DIR / patient_id / series_id
        modality_dirs = [d.name for d in patient_dicom_dir.iterdir() if d.is_dir()]
        if "CT" not in modality_dirs:
            print(f"Skipping non-CT modality in {series_id}")
            continue
        # Step 1: Convert DICOM to NIfTI
        processed_series = process_patient_dicom(
            patient_id, base_dicom_dir=IMAGING_DATA_DIR, series_id=series_id, base_output_dir=OUT_DIR
        )

        if not processed_series:
            print(f"No valid series found for patient {patient_id}")
            continue

        # Step 2: Generate AI segmentations for each series
        patient_results = {
            "patient_id": patient_id,
            "series_count": len(processed_series),
            "series_data": [],
        }

        for series_info in processed_series:
            print(f"  Processing series {series_info['series_id']}...")

            # Generate AI overlay
            segmentation_results = generate_ai_segmentation(
                series_info["nifti_path"], patient_id, series_info["series_id"]
            )

            # Combine series info with segmentation results
            series_data = {**series_info}
            if segmentation_results:
                series_data["ai_segmentation"] = segmentation_results
                series_data["has_overlay"] = True
            else:
                series_data["has_overlay"] = False

            patient_results["series_data"].append(series_data)

        all_results[patient_id] = patient_results
        print(f"Completed processing patient {patient_id}")

    return all_results


def main():
    """
    Main function for UX integration - processes all patients and generates overlays.
    """
    print("=== OncoAgent Medical Image Parser - UX Integration ===")

    # Process all available patients
    # You can specify specific patients: patient_ids=['PAT40121', 'PAT41377']
    # Or leave as None to auto-detect all patients
    results = process_all_patients(patient_ids=[("PAT41377", "1.2.392.200036.9116.2.6.1.44063.1796259056.1738547378.117518")])

    # Print summary
    print("\n=== PROCESSING SUMMARY ===")
    for patient_id, patient_data in results.items():
        print(f"\nPatient {patient_id}:")
        print(f"  Series processed: {patient_data['series_count']}")

        for series in patient_data["series_data"]:
            print(f"  Series {series['series_id']}:")
            print(f"    DICOM files: {series['dicom_file_count']}")
            print(f"    NIfTI file: {os.path.basename(series['nifti_path'])}")

            if series["has_overlay"]:
                ai_data = series["ai_segmentation"]
                print(f"    AI Overlay: ✓ Generated")
                print(f"    Tumor Volume: {ai_data['volume_cm3']} cm³")
                print(
                    f"    Max Dimensions: {ai_data['largest_inplane_dimensions_cm']} cm"
                )
            else:
                print(f"    AI Overlay: ✗ Failed")

    print(f"\n=== UX INTEGRATION READY ===")
    print("Files are organized for frontend integration:")
    print("1. DICOM files: Available in /dicom/<patientID>/CT/<series>/")
    print("2. NIfTI files: Available in /nifti_output/<patientID>/series_<series>/")
    print(
        "3. AI Overlays: Available in /nifti_output/<patientID>/series_<series>/overlays/"
    )
    print("4. Metrics: JSON files with quantitative measurements")

    return results


def process_single_patient_with_ai(patient_id):
    """
    Full processing: DICOM to NIfTI + AI overlays (slower but complete).

    Args:
        patient_id: Patient identifier (e.g., 'pat40121')

    Returns:
        Patient processing results with AI overlays
    """
    results = process_all_patients(patient_ids=[patient_id])
    return results.get(patient_id, None)


def process_single_patient_fast(patient_id):
    """
    Fast version: Only convert DICOM to NIfTI (skip AI processing for speed).

    Args:
        patient_id: Patient identifier (e.g., 'pat40121')

    Returns:
        Patient processing results
    """
    print(f"=== Fast Processing Patient {patient_id} ===")

    # Step 1: Convert DICOM to NIfTI only
    processed_series = process_patient_dicom(patient_id)

    if not processed_series:
        print(f"No valid series found for patient {patient_id}")
        return None

    # Step 2: Return results without AI processing
    patient_results = {
        "patient_id": patient_id,
        "series_count": len(processed_series),
        "series_data": processed_series,
        "processing_type": "dicom_to_nifti_only",
    }

    print(f"Fast processing completed for patient {patient_id}")
    return patient_results


def process_single_patient(patient_id):
    """
    Convenience function to process a single patient - useful for API calls from frontend.
    Now uses fast processing by default to avoid timeouts.

    Args:
        patient_id: Patient identifier (e.g., 'pat40121')

    Returns:
        Patient processing results
    """
    # Use fast processing to avoid timeouts
    return process_single_patient_fast(patient_id)


if __name__ == "__main__":
    main()
