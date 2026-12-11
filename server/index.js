// server/index.js
// Allows for access to mongoose models from anywhere:
const globals = require("./config/globals");

const express = require("express");
const { Nuxt, Builder } = require("nuxt");
const http = require("http"); // Include http for server listening
const app = express();

// Use cors, body parser, and morgan for dev logging
const logger = require("morgan");
const cors = require("cors");
const bodyParser = require("body-parser");
const cookieParser = require("cookie-parser"); // Include cookie-parser

// Leverage development logging, Cors, body parser, for url and json
app.use(logger("dev"));
app.use(cors());
app.use(bodyParser.urlencoded({ extended: "true" })); // url data
app.use(bodyParser.json()); // json data
app.use(cookieParser()); // Initialize cookie-parser to handle cookies

// Import and Set Nuxt.js options
let config = require("../nuxt.config.js");
config.dev = !(
  process.env.NODE_ENV === "production" || process.env.NODE_ENV === "staging"
);

// Middleware to handle cookies based on environment security
app.use((req, res, next) => {
  const isSecure = req.secure || req.headers["x-forwarded-proto"] === "https"; // Check if the request is secure
  res.cookie("example", "test", {
    httpOnly: true,
    secure: isSecure, // Only set Secure flag on HTTPS connections
    sameSite: isSecure ? "None" : "Lax", // Use 'None' for Secure connections; otherwise, 'Lax'
  });
  next();
});

// RESTful routes
require("./config/routes")(app);

// MongoDB DAD
const dbconfig = require("./config/dbconfig");

// Establish Mongoose Connection to MongoDB
require("./config/mongoose")(dbconfig);

async function start() {
  // Init Nuxt.js
  const nuxt = new Nuxt(config);

  let { host, port } = nuxt.options.server;

  if (process.env.NODE_ENV === "staging" && process.env.STAGE_SERVER_BASE_URL) {
    // If in staging, override the host and port based on STAGE_SERVER_BASE_URL
    const stagingUrl = new URL(process.env.STAGE_SERVER_BASE_URL);
    host = stagingUrl.hostname;
    port = stagingUrl.port || process.env.PORT || 3000; // Fallback to PORT or 3000 if no port in URL
  } else {
    // Default to environment PORT or Nuxt's port
    port = process.env.PORT || port;
  }

  // Build in development mode only
  if (config.dev) {
    const builder = new Builder(nuxt);
    await builder.build();
  } else {
    await nuxt.ready();
  }

  // Give Nuxt middleware to express
  app.use(nuxt.render);

  // Initialize app to listen on determined port and host
  app.listen(port, host, () => {
    console.log(`Server listening on http://${host}:${port}`);
    console.log(`Database Connection Mounted On: ${dbconfig.db}`);
  });
}

start();
