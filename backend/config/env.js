const getRequiredEnv = (name) => {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is required`);
  }

  return value;
};

const defaultAllowedOrigins = [
  "https://canvasync-zeta.vercel.app",
  "https://canvasync-cquidrud4-krishnasoni10s-projects.vercel.app",
];

const vercelPreviewOriginPattern =
  /^https:\/\/canvasync-[a-z0-9-]+-krishnasoni10s-projects\.vercel\.app$/;

const normalizeOrigin = (origin) => origin?.trim().replace(/\/$/, "");

const getAllowedOrigins = () => {
  const origins = [
    process.env.CORS_ORIGIN,
    process.env.FRONTEND_URL,
    ...defaultAllowedOrigins,
  ]
    .filter(Boolean)
    .join(",");

  if (!origins) {
    throw new Error("CORS_ORIGIN is required in production");
  }

  return [...new Set(origins
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean))];
};

const isAllowedOrigin = (origin) => {
  const normalizedOrigin = normalizeOrigin(origin);

  if (!normalizedOrigin) {
    return true;
  }

  return (
    getAllowedOrigins().includes(normalizedOrigin) ||
    vercelPreviewOriginPattern.test(normalizedOrigin)
  );
};

module.exports = {
  getAllowedOrigins,
  isAllowedOrigin,
  jwtSecret: getRequiredEnv("JWT_SECRET"),
  port: process.env.PORT || 5000,
};
