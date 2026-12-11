<template>
  <v-container fluid class="fill-height d-flex align-center justify-center">
    <v-snackbar v-model="snackbar" :timeout="3000" :color="snackbarColor">
      {{ snackbarText }}
      <v-btn icon @click="snackbar = false">
        <v-icon>mdi-close</v-icon>
      </v-btn>
    </v-snackbar>

    <v-sheet max-width="400" class="mx-auto pa-4" elevation="3">
      <!-- Image at the top -->
      <v-img src="/findfans-text.png" height="115" contain class="mb-4"></v-img>

      <!-- Reset Password Form -->
      <v-form @submit.prevent="onSubmit">
        <v-text-field
          v-model="username"
          label="Email"
          :rules="emailRules"
          outlined
          clearable
          prepend-inner-icon="mdi-email"
          required
        ></v-text-field>

        <!-- Centered Reset Button -->
        <v-row justify="center" class="mt-3">
          <v-btn :loading="loading" color="primarypink" outlined type="submit">
            Reset Password
          </v-btn>
        </v-row>
      </v-form>

      <!-- Back to Login Link -->
      <v-row justify="center" class="mt-4">
        <nuxt-link to="/authentication">Back to Login</nuxt-link>
      </v-row>
    </v-sheet>
  </v-container>
</template>

<script>
import { mapActions } from "vuex";

export default {
  data() {
    return {
      username: "",
      loading: false,
      snackbar: false,
      snackbarText: "",
      snackbarColor: "success",
    };
  },
  computed: {
    emailRules() {
      return [
        (v) => !!v || "Email is required",
        (v) => /.+@.+\..+/.test(v) || "E-mail must be valid",
      ];
    },
  },
  methods: {
    ...mapActions("authentication", ["POST_FORGOT_PASSWORD"]),
    onSubmit() {
      this.loading = true;
      this.POST_FORGOT_PASSWORD({ username: this.username })
        .then(() => {
          this.snackbarText = "Check your email to reset your password.";
          this.snackbarColor = "success";
          this.snackbar = true;
        })
        .catch((error) => {
          this.snackbarText =
            "Error: " +
            (error.response?.data?.message || "Failed to send reset email.");
          this.snackbarColor = "error";
          this.snackbar = true;
        })
        .finally(() => {
          this.loading = false;
        });
    },
  },
};
</script>

<style scoped></style>
