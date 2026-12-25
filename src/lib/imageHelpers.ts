// Client-side image compression and GitHub / local / URL path resolution helpers

export const MAX_DATA_IMAGE_LENGTH = 750000; // Matches firestore.rules & firebase-blueprint.json
export const MAX_PATH_OR_URL_LENGTH = 2048;

const DATA_IMAGE_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
] as const;

const HTTP_URL_REGEX = /^https?:\/\/[^\s]+$/;
const ROOT_LOCAL_PATH_REGEX = /^\/[a-zA-Z0-9._/%-]+$/;
const GITHUB_OR_REL_PATH_REGEX = /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._/@%-]+$/;

export function isDataImageUrl(value: string): boolean {
  return (
    value.length >= 30 &&
    value.length <= MAX_DATA_IMAGE_LENGTH &&
    DATA_IMAGE_PREFIXES.some((prefix) => value.startsWith(prefix))
  );
}

export function isValidImageReference(
  raw: string,
  allowEmpty = false,
): boolean {
  const value = raw.trim();
  if (!value) return allowEmpty;
  if (isDataImageUrl(value)) return true;
  if (value.length > MAX_PATH_OR_URL_LENGTH) return false;
  if (value.includes('..')) return false;
  return (
    HTTP_URL_REGEX.test(value) ||
    ROOT_LOCAL_PATH_REGEX.test(value) ||
    GITHUB_OR_REL_PATH_REGEX.test(value)
  );
}

export function describeImageSource(raw: string): string {
  const value = raw.trim();
  if (!value) return 'No photo';
  if (isDataImageUrl(value)) {
    const kb = Math.round((value.length * 3) / 4 / 1024);
    return `Uploaded photo (~${kb} KB)`;
  }
  return value;
}

/**
 * Strips leading https:// or http:// from GitHub links when desired,
 * keeping clean non-https:// GitHub paths stored in Firestore.
 */
export function normalizeGitHubInput(raw: string): string {
  const trimmed = raw.trim();
  if (isDataImageUrl(trimmed)) return trimmed;
  if (/^https?:\/\/(github\.com|raw\.githubusercontent\.com)\//i.test(trimmed)) {
    return trimmed.replace(/^https?:\/\//i, '');
  }
  return trimmed;
}

/**
 * Resolves stored photo references (uploaded data URIs, GitHub paths without https://,
 * local repo paths, or public URLs) into a browser-renderable <img src>.
 */
export function resolvePhotoSrc(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  if (isDataImageUrl(value)) return value;

  // Already a root-relative path such as /src/assets/images/...
  if (value.startsWith('/')) return value;

  // Full http(s) URL (normalize github.com blob/raw links so images actually load)
  if (/^https?:\/\//i.test(value)) {
    const ghMatch = value.match(
      /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/i,
    );
    if (ghMatch) {
      return `https://raw.githubusercontent.com/${ghMatch[1]}/${ghMatch[2]}/${ghMatch[3]}`;
    }
    return value;
  }

  // raw.githubusercontent.com/... (without https://)
  if (/^raw\.githubusercontent\.com\//i.test(value)) {
    return `https://${value}`;
  }

  // github.com/owner/repo/blob|raw/branch/path (without https://)
  const ghBlobMatch = value.match(
    /^github\.com\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/i,
  );
  if (ghBlobMatch) {
    return `https://raw.githubusercontent.com/${ghBlobMatch[1]}/${ghBlobMatch[2]}/${ghBlobMatch[3]}`;
  }

  // github.com/owner/repo/branch/path (without https://)
  const ghDirectMatch = value.match(/^github\.com\/([^/]+)\/([^/]+)\/(.+)$/i);
  if (ghDirectMatch) {
    return `https://raw.githubusercontent.com/${ghDirectMatch[1]}/${ghDirectMatch[2]}/${ghDirectMatch[3]}`;
  }

  // Explicit branch suffix syntax: owner/repo/path/to/file.jpg@branch
  const atIndex = value.lastIndexOf('@');
  if (atIndex > 0) {
    const pathPart = value.slice(0, atIndex);
    const branchPart = value.slice(atIndex + 1);
    const parts = pathPart.split('/').filter(Boolean);
    if (parts.length >= 3 && branchPart) {
      const [owner, repo, ...rest] = parts;
      return `https://raw.githubusercontent.com/${owner}/${repo}/${branchPart}/${rest.join('/')}`;
    }
  }

  // GitHub shorthand without https://
  const segments = value.split('/').filter(Boolean);
  if (segments.length >= 4) {
    // Example: username/repo/main/images/campus.jpg
    const [owner, repo, branch, ...rest] = segments;
    return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${rest.join('/')}`;
  }
  if (
    segments.length === 3 &&
    /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(segments[2])
  ) {
    // Example: username/repo/campus.jpg -> defaults to main branch
    const [owner, repo, filePath] = segments;
    return `https://raw.githubusercontent.com/${owner}/${repo}/main/${filePath}`;
  }

  // Local relative path such as images/campus.jpg
  return `/${value}`;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Resizes and compresses a selected image file so it fits comfortably inside
 * Firestore's 1 MiB document limit and passes security rule size validation.
 */
export async function compressImageFile(
  file: File,
  options: { maxDimension: number; targetMaxChars?: number },
): Promise<{ dataUrl: string; sizeKb: number }> {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedTypes.includes(file.type.toLowerCase())) {
    throw new Error('Please select a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file is too large (max 15 MB before compression).');
  }

  const targetMaxChars = Math.min(
    options.targetMaxChars ?? 360000,
    MAX_DATA_IMAGE_LENGTH,
  );
  const img = await loadImageFromFile(file);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to process image in this browser.');
  }

  const qualities = [0.84, 0.76, 0.66, 0.56, 0.46];
  const scaleSteps = [1, 0.85, 0.7, 0.55];

  let bestDataUrl = '';
  for (const scale of scaleSteps) {
    const maxDim = Math.round(options.maxDimension * scale);
    const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));

    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of qualities) {
      const candidate = canvas.toDataURL('image/jpeg', quality);
      bestDataUrl = candidate;
      if (candidate.length <= targetMaxChars) {
        return {
          dataUrl: candidate,
          sizeKb: Math.round((candidate.length * 3) / 4 / 1024),
        };
      }
    }
  }

  if (bestDataUrl && bestDataUrl.length <= MAX_DATA_IMAGE_LENGTH) {
    return {
      dataUrl: bestDataUrl,
      sizeKb: Math.round((bestDataUrl.length * 3) / 4 / 1024),
    };
  }

  throw new Error(
    'Image could not be compressed small enough to store in Firestore. Try a smaller photo or a GitHub path.',
  );
}
