<template>
  <!-- v-container centered horizontally and vertically -->
  <v-container
    class="fill-height d-flex align-center justify-center text-center"
    fluid
  >
    <v-form @submit.prevent="signupSuccess">
      <h3 class="primarypink--text">
        You are now ready to be found by your target audience
      </h3>

      <v-btn
        :loading="loading"
        outlined
        color="primarypink"
        class="primarypink--text"
        :style="{ 'border-radius': '8px' }"
        type="submit"
        block
      >
        Continue to Login
      </v-btn>
    </v-form>
  </v-container>
</template>

<script>
export default {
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

<style scoped>
.fill-height {
  height: 100vh; /* Ensures full viewport height */
}

.text-center {
  text-align: center;
}

h3 {
  margin-bottom: 20px;
  font-size: 1.8rem;
}
</style>
