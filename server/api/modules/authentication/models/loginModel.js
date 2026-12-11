const mongoose = require("mongoose");
const { Schema } = mongoose;

const Bcrypt = require("bcryptjs");
const randomstring = require("randomstring");
const jwt = require("jsonwebtoken");
const Mail = require("@fullstackjs/mail");
const PasswordReset = require("../models/passwordResetModel");

const LoginSchema = new Schema({
  username: String,
  email: String,
  token: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  password: String,
  emailConfirmedAt: Date,
  emailConfirmCode: String,
  roles: { type: [String], default: ['default'] },  // Default role of 'default'
  profilesRemaining: { type: Number, default: 3 }  // New field with default value of 3
});

// instance method to use jwt to generate a token
LoginSchema.methods.generateToken = function() {
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET);
};

// compare plain text password and encrypted password
LoginSchema.methods.passComp = function(plainPassword, encryptedPassword) {
  return Bcrypt.compareSync(plainPassword, encryptedPassword);
};

// forgot password, generate random string
LoginSchema.methods.forgotPassword = async function() {
  const token = randomstring.generate(72);
  await PasswordReset.create({
    token,
    email: this.email,
    createdAt: new Date(),
  });

  let baseURL;
  switch (process.env.NODE_ENV) {
    case "development":
      baseURL = process.env.DEV_SERVER_BASE_URL;
      break;
    case "staging":
      baseURL = process.env.STAGE_SERVER_BASE_URL;
      break;
    case "production":
      baseURL = process.env.PROD_SERVER_BASE_URL;
      break;
    default:
      baseURL = process.env.DEV_SERVER_BASE_URL;
  }

  await new Mail("forgot-password")
    .to(this.email)
    .subject("Password reset")
    .data({
      url: `${baseURL}/authentication/forgot/${token}`,
      name: "", // Populate as necessary
    })
    .send();
};

module.exports = mongoose.model("Login", LoginSchema);
