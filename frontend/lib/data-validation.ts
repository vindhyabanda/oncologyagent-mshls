// Client-safe data path utilities (no Node.js imports)
// For server-side validation, see server-validation.ts

export function getDataPath(): string {
  // This can be used on both client and server
  return process.env.NIFTI_DATA_PATH || '/app/data/nifti_output';
}