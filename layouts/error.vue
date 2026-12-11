<template>
  <v-container class="fill-height" fluid>
    <v-row align="center" justify="center">
      <v-col cols="12" sm="8" md="6">
        <v-card class="elevation-12" outlined>
          <v-toolbar color="primarypink" dark>
            <v-toolbar-title>Access Denied</v-toolbar-title>
          </v-toolbar>
          <v-card-text class="text-center">
            <v-icon large color="primarypink">mdi-lock</v-icon>
            <h1 class="headline my-3">
              Not Authorized
            </h1>
            <p>
              You attempted to access this page via an invalid method.
            </p>
          </v-card-text>
          <v-card-actions>
            <v-btn color="primarypink" class="white--text" block to="/"
              >Return to Home</v-btn
            >
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>

<script>
export default {
  // You can still accept the error prop if you plan to use it or simply remove it if unnecessary
  props: ["error"],
  layout: "layout-error", // Assuming you have a custom layout for error pages
};
</script>

<style scoped>
/* You might want to add specific styles here or leave it if the default Vuetify styling is sufficient */
</style>
