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
      <v-card-text>
        <v-form ref="form" @submit.prevent="onSubmit">
          <v-text-field
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            :append-icon="showPassword ? 'mdi-eye' : 'mdi-eye-off'"
            @click:append="showPassword = !showPassword"
            :rules="passwordRules"
            label="New Password"
            prepend-inner-icon="mdi-lock"
            outlined
            clearable
            required
          ></v-text-field>

          <v-text-field
            v-model="confirmPassword"
            :type="showConfirmPassword ? 'text' : 'password'"
            :append-icon="showConfirmPassword ? 'mdi-eye' : 'mdi-eye-off'"
            @click:append="showConfirmPassword = !showConfirmPassword"
            :rules="confirmPasswordRules"
            label="Confirm Password"
            prepend-inner-icon="mdi-lock"
            outlined
            clearable
            required
          ></v-text-field>

          <!-- Centered Reset Button -->
          <v-row justify="center" class="mt-3">
            <v-btn
              :loading="loading"
              color="primarypink"
              outlined
              type="submit"
            >
              Reset Now
            </v-btn>
          </v-row>
        </v-form>
      </v-card-text>
    </v-sheet>
  </v-container>
</template>

<script>
import { mapActions } from "vuex";

export default {
  data() {
    return {
      password: "",
      confirmPassword: "",
      showPassword: false,
      showConfirmPassword: false,
      loading: false,
      snackbar: false,
      snackbarText: "",
      snackbarColor: "success",
    };
  },
  computed: {
    passwordRules() {
      return [
        (v) => !!v || "Password is required",
        (v) => v.length >= 4 || "Password must be at least 4 characters",
      ];
    },
    confirmPasswordRules() {
      return [
        (v) => !!v || "Confirming password is required",
        (v) => v === this.password || "Passwords must match",
      ];
    },
  },
  methods: {
    ...mapActions("authentication", ["POST_RESET_PASSWORD"]),
    onSubmit() {
      if (this.$refs.form.validate()) {
        this.loading = true;
        this.POST_RESET_PASSWORD({
          password: this.password,
          token: this.$route.params.token,
        })
          .then(() => {
            this.snackbarText = "Password reset successful. Redirecting...";
            this.snackbarColor = "success";
            this.snackbar = true;
            setTimeout(() => {
              this.$router.push("/authentication");
            }, 3000);
          })
          .catch((error) => {
            this.snackbarText =
              "Error: " +
              ((error.response && error.response.data.message) ||
                "Failed to reset password.");
            this.snackbarColor = "error";
            this.snackbar = true;
            this.loading = false;
          });
      }
    },
  },
};
</script>

<style scoped></style>
