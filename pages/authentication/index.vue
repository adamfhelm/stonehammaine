<template>
  <v-container fluid class="fill-height d-flex align-center justify-center">
    <v-snackbar v-model="snackbar" :timeout="3000" :color="snackbarColor">
      {{ snackbarText }}
      <v-btn icon @click="snackbar = false">
        <v-icon>mdi-close</v-icon>
      </v-btn>
    </v-snackbar>

    <v-sheet max-width="400" class="mx-auto pa-4" elevation="3">
      <!-- Place the image at the top of the login box -->
      <v-img src="/findfans-text.png" height="115" contain class="mb-4"></v-img>

      <!-- Form Fields for Username and Password -->
      <v-form @submit.prevent="onSubmit" v-model="valid" ref="form">
        <v-text-field
          v-model="login.username"
          label="Email"
          :rules="rules.required"
          outlined
          clearable
          prepend-inner-icon="mdi-account"
          class="mb-3"
        />
        <v-text-field
          v-model="login.password"
          :append-icon="showPassword ? 'mdi-eye' : 'mdi-eye-off'"
          @click:append="showPassword = !showPassword"
          :type="showPassword ? 'text' : 'password'"
          label="Password"
          :rules="rules.required"
          outlined
          clearable
          prepend-inner-icon="mdi-lock"
          class="mb-4"
        />

        <!-- Centered Sign In Button -->
        <v-row justify="center">
          <v-btn
            outlined
            color="primarypink"
            :disabled="buttonDisabled"
            :loading="loading"
            type="submit"
          >
            Sign In
          </v-btn>
        </v-row>
      </v-form>

      <!-- Forgot Password and Signup Links -->
      <v-row justify="center" class="mt-4">
        <v-col cols="auto">
          <nuxt-link to="/authentication/forgot" class="text-body-2">
            Forgot Password
          </nuxt-link>
        </v-col>
        <v-col cols="auto">
          <span class="mx-2">or</span>
        </v-col>
        <v-col cols="auto">
          <nuxt-link to="/authentication/signup" class="text-body-2">
            Sign Up
          </nuxt-link>
        </v-col>
      </v-row>
    </v-sheet>
  </v-container>
</template>

<script>
import { mapActions } from "vuex";

export default {
  data() {
    return {
      valid: false,
      showPassword: false,
      snackbar: false,
      snackbarText: "",
      snackbarColor: "success",
      loading: false,
      buttonDisabled: false,
      login: {
        username: "",
        password: "",
      },
      rules: {
        required: [(v) => !!v || "This field is required"],
      },
    };
  },
  methods: {
    ...mapActions("authentication", ["POST_LOGIN"]),
    async onSubmit() {
      if (this.$refs.form.validate()) {
        try {
          this.loading = true;
          const response = await this.POST_LOGIN(this.login);
          this.snackbarText = "Logged in successfully!";
          this.snackbarColor = "success";
          this.snackbar = true;
          this.$router.push("/");
        } catch (error) {
          this.loading = false;
          this.snackbarText = "Failed to log in.";
          this.snackbarColor = "error";
          this.snackbar = true;
        } finally {
          this.loading = false;
        }
      }
    },
  },
};
</script>

<style scoped></style>
