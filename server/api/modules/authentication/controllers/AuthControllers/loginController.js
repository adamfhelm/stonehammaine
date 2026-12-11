
// Get user login object from the database by username
async function getLogin(username) {
  try {
    return await Login.findOne({ username: username });
  } catch (error) {
    console.error("Error fetching user from database:", error);
    throw new Error('Database access failed'); // Propagate the error
  }
}

exports.LoginAction = async (req, res) => {
  const { username, password } = req.body;

  try {
    const loginObject = await getLogin(username);

    if (!loginObject) {
      return res.status(404).json({ message: "This user does not exist" });
    }

    // Check if password is correct
    if (loginObject.passComp(password, loginObject.password)) {
      const token = loginObject.generateToken(); // Assume generateToken is a method of the Login model
      return res.json({
        username: loginObject.username,
        token: token,
        roles: loginObject.roles,
        loginId: loginObject._id,  // Include MongoDB _id as loginId in the response
        profilesRemaining: loginObject.profilesRemaining
      });
    } else {
      return res.status(401).json({ message: "Password is incorrect" });
    }
  } catch (error) {
    console.error("Login action failed:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

exports.createLogin = async (req, res) => {
  const newLogin = new Login({
    ...req.body,
    email: req.body.username // Assuming username and email are the same
  });

  try {
    const savedLogin = await newLogin.save();
    const token = newLogin.generateToken(); // Assume generateToken is a method of the Login model
    res.status(201).json({
      message: "Login created successfully",
      loginId: savedLogin._id, // Return the _id of the new login
      token: token
    });
  } catch (error) {
    console.error("Failed to create login:", error);
    res.status(500).json({ message: "Failed to create new user" });
  }
};