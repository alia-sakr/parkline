const jwt = require("jsonwebtoken");

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return secret;
}

// Token carries the user id, the user's car QR id and role.
function signToken(user, car) {
  return jwt.sign(
    { sub: String(user._id), qrId: car ? car.qrId : null, role: user.role || "driver" },
    getSecret(),
    { expiresIn: "7d" }
  );
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer (.+)$/);
  if (!match) return res.status(401).json({ error: "Please log in first." });
  try {
    req.user = jwt.verify(match[1], getSecret());
    return next();
  } catch {
    return res.status(401).json({ error: "Your session has expired. Please log in again." });
  }
}

function requireRole(...roles) {
  return (req, res, next) =>
    requireAuth(req, res, () =>
      roles.includes(req.user.role) ? next() : res.status(403).json({ error: "Not allowed." })
    );
}

// Drivers may only read data for their own car's QR id; admins may read any.
function requireOwnQr(param = "qrId") {
  return (req, res, next) =>
    requireAuth(req, res, () =>
      req.user.role === "admin" || req.user.qrId === req.params[param]
        ? next()
        : res.status(403).json({ error: "Not allowed." })
    );
}

module.exports = { signToken, requireAuth, requireRole, requireOwnQr };
