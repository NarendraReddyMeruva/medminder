const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'jwt_access_secret_key_12345';

const authMiddleware = (req, res, next) => {
  // Read token from Authorization header
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access denied. No authentication token provided.' });
  }

  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.user = verified; // { id, role }
    next();
  } catch (err) {
    res.status(403).json({ message: 'Access forbidden. Invalid or expired token.' });
  }
};

module.exports = authMiddleware;
