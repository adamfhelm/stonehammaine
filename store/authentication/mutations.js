export default {
    SET_AUTH(state, { username, token, roles, loginId, profilesRemaining }) {
        state.username = username;
        state.token = token;
        state.roles = roles;
        state.loginId = loginId; // Store loginId in the state
        state.profilesRemaining = profilesRemaining;
      },
      UNSET_AUTH(state) {
        state.username = null;
        state.token = null;
        state.roles = [];
        state.loginId = null; // Clear loginId from the state
      },
      SET_PROFILES_REMAINING(state, profiles) {
        state.profilesRemaining = profiles;
      },
      // add the users' managed profiles to the profiles array.
      SET_PROFILES(state, profiles) {
        state.profiles = profiles;
      },
}