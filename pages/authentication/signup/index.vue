<template>
  <v-container fluid class="fill-height d-flex align-center justify-center">
    <v-snackbar v-model="snackbar" :timeout="3000" :color="snackbarColor">
      {{ snackbarText }}
      <v-btn icon @click="snackbar = false">
        <v-icon>mdi-close</v-icon>
      </v-btn>
    </v-snackbar>

    <v-sheet max-width="400" class="mx-auto pa-4" elevation="3">
      <!-- Place the image at the top of the signup box -->
      <v-img src="/findfans-text.png" height="115" contain class="mb-4"></v-img>

      <!-- Form Fields for Email, Password, and Confirm Password -->
      <v-card-text>
        <signup-form
          @createOrUpdate="createOrUpdate"
          :buttonColor="buttonColor"
          :loading="loading"
          :login="login"
        />
      </v-card-text>
    </v-sheet>
  </v-container>
</template>

<script>
import SignupForm from "@/components/authentication/AuthenticationSignupForm.vue";

export default {
  components: {
    SignupForm,
  },
  data: () => ({
    loading: false,
    buttonColor: "primarypink",
    login: { username: "", password: "" },
    snackbar: false,
    snackbarText: "",
    snackbarColor: "success",
    error: false,
    errorMessage: "",
  }),
  methods: {
    async createOrUpdate(userCredentials) {
      try {
        this.loading = true;
        this.login = userCredentials;
        const response = await this.$store.dispatch(
          "authentication/CREATE_LOGIN",
          userCredentials
        );
        this.$router.push(
          "/authentication/signup/confirm/confirm-message-sent"
        );
      } catch (error) {
        this.loading = false;
        this.snackbarText =
          error.response?.data?.username || "An error occurred";
        this.snackbarColor = "error";
        this.snackbar = true;
      }
    },
  },
};
</script>

<style scoped lang="scss"></style>
