const { cloudinary, initCloudinary } = require("../config/cloudinary");

async function uploadImage(req, res) {
  const { data, folder, resourceType } = req.body || {};
  if (!data) {
    return res.status(400).json({ error: "Image data is required" });
  }

  initCloudinary();

  const inferredType = data.startsWith("data:video") ? "video" : "image";
  const type = resourceType || inferredType;

  const result = await cloudinary.uploader.upload(data, {
    folder: folder || "aaha",
    resource_type: type
  });

  return res.json({ url: result.secure_url });
}

async function getUploadSignature(req, res) {
  const { folder, resourceType } = req.body || {};
  initCloudinary();
  const timestamp = Math.floor(Date.now() / 1000);
  const safeFolder = folder || "aaha";
  const safeResourceType = resourceType || "auto";
  // Important: `resource_type` must be passed in upload URL path, not signed payload.
  // Including it in signature can cause "Invalid Signature" from Cloudinary.
  const payload = { timestamp, folder: safeFolder };
  const signature = cloudinary.utils.api_sign_request(payload, process.env.CLOUDINARY_API_SECRET);
  return res.json({
    timestamp,
    signature,
    folder: safeFolder,
    resourceType: safeResourceType,
    apiKey: process.env.CLOUDINARY_API_KEY,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME
  });
}

module.exports = { uploadImage, getUploadSignature };
