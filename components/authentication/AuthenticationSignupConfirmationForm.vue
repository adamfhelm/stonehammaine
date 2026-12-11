<template>
  <section class="background">
    <v-container class="entire" fluid>
      <v-card>
        <v-card-text class="center-align">
          <!-- Use the AuthenticationSignupConfirmationForm component here -->
          <authentication-signup-confirmation-form
            @signup-success="signupSuccess"
            :button-color="buttonColor"
            :loading="loading"
          />
        </v-card-text>
      </v-card>
    </v-container>
  </section>
</template>

<script>
import AuthenticationSignupConfirmationForm from "@/components/authentication/AuthenticationSignupConfirmationForm.vue"; // Correct path

export default {
  components: {
    AuthenticationSignupConfirmationForm, // Register the component
  },
  data() {
    return {
      loading: false,
      buttonColor: "green",
    };
  },
  methods: {
    async signupSuccess() {
      try {
        this.loading = true;
        await this.$store.dispatch("authentication/POST_CONFIRM_LOGIN", {
          emailConfirmToken: this.$route.params.emailConfirmCode,
        });
        this.loading = false;
        this.$router.push("/authentication");
      } catch (error) {
        this.loading = false;
        this.$toast.error(error.response.data.password || "Error");
        console.error("error", error.response.data);
      }
    },
  },
};
</script>

<style scoped lang="scss">
// Add your styles here if necessary
</style>
