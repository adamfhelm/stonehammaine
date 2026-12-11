const mongoose = require("mongoose");

const db = mongoose.connection;

// Use config to make a connection

module.exports = (dbconfig) => {
  mongoose.connect(dbconfig.db);
};
//throw connection errors
db.on("error", console.error.bind(console, "connection error:"));

// log that we're opened
db.once("open", () => {
  console.log("Database Opened");
});

//set mongoose promises globally
mongoose.Promise = global.Promise;
