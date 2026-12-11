const { LoginAction } = require("./loginController");
const LoginConfirm = require("../../models/loginConfirmModel");

// create new login document with username and password initiated in new login and confirmed
// in the sent e-mail.
const processNewLoginRequest = async (param, res) => {
  const loginBody = {
    email: param.username,
    username: param.username,
    password: param.password,
    createdAt: param.createdAt,
    token: param.token,
  };
  const newLogin = new Login(loginBody);

  try {
    const login = await newLogin.save();
    const token = loginBody.token;

    // console.log(`Login Added: ${login.username} Added`);

    const removedDocument = await LoginConfirm.deleteOne({ token: token });

    if (removedDocument.deletedCount > 0) {
      console.log(`This document has been removed`);
      return res.json({
        message: "Login Successfully Created",
      });
    } else {
      console.log("This process was interrupted.");
    }
  } catch (err) {
    return res.send(err);
  }
};

// request initiated from client interface

exports.confirmLogin = async (req, res) => {
  const emailConfirmToken = req.body.emailConfirmToken;

  // check this is an active pending login request
  const pendingLoginRequest = await LoginConfirm.findOne({
    emailConfirmCode: emailConfirmToken,
  });

  // if login is pending continue to process
  if (pendingLoginRequest !== null) {
    processNewLoginRequest(pendingLoginRequest, res);
  } else {
    return res.status(422).json({
      username: "No login with this email exists",
    });
  }
};
