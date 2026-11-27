const jwt = require("jsonwebtoken");

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return secret;
}

// Token carries the user id, the user's car QR id, role, and whether it's a demo account.
function signToken(user, car) {
  return jwt.sign(
    { sub: String(user._id), qrId: car ? car.qrId : null, role: user.role || "driver", demo: !!user.isDemo },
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

// Demo accounts are shared by every visitor, so they can't do anything that
// reaches real users or can't be undone by the daily reset.
function blockDemo(req, res, next) {
  if (req.user && req.user.demo) {
    return res.status(403).json({ error: "This isn't available in the demo. Create an account to use it." });
  }
  return next();
}

module.exports = { signToken, requireAuth, requireRole, requireOwnQr, blockDemo };
