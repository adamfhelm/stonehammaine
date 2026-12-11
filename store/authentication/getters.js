export default {
    isAuthenticated(state) {
        return !!state.token;
      },
      // Adding a getter for loginId to be used wherever needed
      loginId(state) {
        return state.loginId;
      }
}