const mongoose = require("mongoose");

const db = mongoose.connection;

// Use config to make a connection

module.exports = (dbconfig) => {
  // The visitor site runs without a database: skip connecting until MONGODB_URI is set.
  if (!dbconfig.db) {
    console.warn("MONGODB_URI is not set: running without a database.");
    return;
  }
  // Catch here so a bad address or an unreachable database is logged instead of crashing the server.
  mongoose.connect(dbconfig.db).catch((err) => {
    console.error("MongoDB connection failed:", err.message);
  });
};
//throw connection errors
db.on("error", console.error.bind(console, "connection error:"));

// log that we're opened
db.once("open", () => {
  console.log("Database Opened");
});

//set mongoose promises globally
mongoose.Promise = global.Promise;
