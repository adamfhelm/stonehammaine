<template>
  <v-form ref="form" @submit.prevent="onSubmit">
    <v-text-field
      label="Email"
      v-model="username"
      :rules="emailRules"
      outlined
      clearable
      prepend-inner-icon="mdi-account"
      required
    ></v-text-field>

    <v-text-field
      label="Password"
      :append-icon="showPassword ? 'mdi-eye' : 'mdi-eye-off'"
      @click:append="showPassword = !showPassword"
      :type="showPassword ? 'text' : 'password'"
      v-model="password"
      :rules="passwordRules"
      outlined
      clearable
      prepend-inner-icon="mdi-lock"
      required
    ></v-text-field>

    <v-text-field
      label="Confirm Password"
      :append-icon="showConfirmPassword ? 'mdi-eye' : 'mdi-eye-off'"
      @click:append="showConfirmPassword = !showConfirmPassword"
      :type="showConfirmPassword ? 'text' : 'password'"
      v-model="confirmPassword"
      :rules="confirmPasswordRules"
      outlined
      clearable
      prepend-inner-icon="mdi-lock"
      required
    ></v-text-field>

    <!-- Centered Sign Up Button -->
    <v-row justify="center" class="mt-3">
      <v-btn :loading="loading" :color="buttonColor" type="submit" outlined>
        Sign Up
      </v-btn>
    </v-row>
  </v-form>
</template>

<script>
export default {
  props: {
    loading: { type: Boolean, default: false },
    buttonColor: { type: String, default: "primarypink" },
  },
  data: () => ({
    username: "",
    password: "",
    confirmPassword: "",
    showPassword: false,
    showConfirmPassword: false,
  }),
  computed: {
    emailRules() {
      return [
        (v) => !!v || "Email is required",
        (v) => /.+@.+\..+/.test(v) || "E-mail must be valid",
      ];
    },
    passwordRules() {
      return [
        (v) => !!v || "Password is required",
        (v) => v.length >= 8 || "Password must be at least 8 characters",
      ];
    },
    confirmPasswordRules() {
      return [
        (v) => !!v || "Confirm password is required",
        (v) => v === this.password || "Passwords must match",
      ];
    },
  },
  methods: {
    onSubmit() {
      if (this.$refs.form.validate()) {
        const userCredentials = {
          username: this.username,
          password: this.password,
        };
        this.$emit("createOrUpdate", userCredentials);
      }
    },
  },
};
</script>

<style scoped></style>
