<template>
  <v-app>
    <v-navigation-drawer app>
      <!-- Sidebar content (e.g., links to admin pages) -->
    </v-navigation-drawer>

    <v-app-bar app color="primary">
      <v-toolbar-title>Admin</v-toolbar-title>
    </v-app-bar>

    <v-main>
      <v-container>
        <nuxt />
      </v-container>
    </v-main>
  </v-app>
</template>

<script>
export default {};
</script>
