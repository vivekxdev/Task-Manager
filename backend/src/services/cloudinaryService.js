import crypto from 'node:crypto';

export const isCloudinaryConfigured = (env = process.env) => Boolean(
  env.CLOUDINARY_CLOUD_NAME?.trim() &&
  env.CLOUDINARY_API_KEY?.trim() &&
  env.CLOUDINARY_API_SECRET?.trim()
);

export const createUploadSignature = ({ folder = 'taskflow-pro/attachments' } = {}, env = process.env) => {
  if (!isCloudinaryConfigured(env)) {
    return null;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = `folder=${folder}&timestamp=${timestamp}`;
  const signature = crypto
    .createHash('sha1')
    .update(`${paramsToSign}${env.CLOUDINARY_API_SECRET.trim()}`)
    .digest('hex');

  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME.trim(),
    apiKey: env.CLOUDINARY_API_KEY.trim(),
    timestamp,
    folder,
    signature
  };
};

export const isAllowedAttachmentUrl = (url, env = process.env) => {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname !== 'res.cloudinary.com') return false;
    const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim();
    if (cloudName && !parsed.pathname.startsWith(`/${cloudName}/`)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};
