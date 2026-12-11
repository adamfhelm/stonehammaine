// middleware/validateApiKey.js

module.exports = function(req, res, next) {
  const apiKey = req.headers["x-api-key"];
  if (apiKey === process.env.EXPECTED_API_KEY) {
    next();
  } else {
    res.status(401).json({ message: "Not Authorized Sucka" });
  }
};
