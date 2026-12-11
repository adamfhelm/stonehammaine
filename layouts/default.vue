<template>
  <v-app>
    <!-- App Bar with Dropdown Menu -->
    <v-app-bar app>
      <v-toolbar-title class="primarypink--text">Recipes App</v-toolbar-title>

      <!-- Spacer to push dropdown menu to the right -->
      <v-spacer></v-spacer>

      <!-- Dropdown Menu -->
      <v-menu offset-y>
        <template v-slot:activator="{ on, attrs }">
          <v-btn v-bind="attrs" v-on="on" icon>
            <v-icon>mdi-menu</v-icon>
          </v-btn>
        </template>
        <v-list>
          <v-list-item
            v-for="(item, index) in menuItems"
            :key="index"
            :to="item.link"
            @click="navigate(item.link)"
          >
            <v-list-item-title>{{ item.title }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
    </v-app-bar>

    <!-- Main Content -->
    <v-main>
      <nuxt />
    </v-main>

    <!-- Footer -->
    <v-footer app>
      <!-- Footer Content -->
    </v-footer>
  </v-app>
</template>

<script>
export default {
  data() {
    return {
      menuItems: [
        { title: "Admin Dashboard", link: "/admin" },
        { title: "Settings", link: "/admin/settings" },
        // Add more links as needed
      ],
    };
  },
  methods: {
    navigate(link) {
      this.$router.push(link);
    },
  },
};
</script>
