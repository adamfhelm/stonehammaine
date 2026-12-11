// ./config/routes.js

const validateApiKey = require("../middleware/validateApiKey");
const expressRateLimit = require("express-rate-limit");

// Set up rate limiting
const apiLimiter = expressRateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 400, // limit each IP to 100 requests per windowMs
  message: "Too many requests from this IP, please try again after 15 minutes",
});

module.exports = (app) => {
  // Apply the API key validation middleware to all routes under "/api"
  app.use("/api", validateApiKey);
  app.use("/api", apiLimiter);
  // Now, all routes defined after this middleware in this scope will require a valid API key
  
  require("../api/modules/authentication/routes/AuthRoutes")(app);
};
