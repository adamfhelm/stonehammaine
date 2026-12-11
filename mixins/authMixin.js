// mixins/authMixin.js

export default {
  computed: {
    authMixin() {
      return !!this.$store.state.authentication.username; // Make sure this path matches your store structure
    },
    user() {
      return this.$store.state.authentication; // Adjusted to match the Vuex store structure
    },
  },
  methods: {
    setAuth(payload) {
      console.log("Hello from set auth", payload);
      localStorage.setItem("authentication", JSON.stringify(payload));
      // Use the string identifier for the mutation
      this.$store.commit("authentication/SET_AUTH", payload);
    },
    unsetAuth() {
      localStorage.removeItem("authentication");
      // Dispatch the action using its string identifier
      this.$store.dispatch("authentication/UNSET_AUTH");
      this.$router.push("/");
    },
  },
};
