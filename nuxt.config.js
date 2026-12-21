require("dotenv").config(); // Ensures your .env file is read
const pkg = require("./package");
const colors = require("vuetify/es5/util/colors").default;

module.exports = {
  target: "server",
  telemetry: false,

  head: {
    title: "Stoneham, Maine",
    meta: [
      { charset: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        hid: "description",
        name: "description",
        content:
          "Visitor guide to Stoneham, Maine: lakes, mountains and wilderness next to the White Mountain National Forest.",
      },
    ],
    link: [{ rel: "icon", type: "image/x-icon", href: "/favicon.ico" }],
  },

  loading: { color: "#fff" },
  css: ["~/assets/main.scss"],

  plugins: [
    "~plugins/vuetify.js",
    "~/plugins/globalMixins.js",
    { src: "~/plugins/nuxtClientInit.js", mode: "client" },
    { src: "~/plugins/google-tag-manager.client.js", mode: "client" }, // live domain only
    "~/plugins/vuelidate.js",
    "~/plugins/v-tooltip.js",
    "~/plugins/global-icons.js",
  ],

  components: true,

  buildModules: ["@nuxtjs/vuetify"],

  modules: ["@nuxtjs/axios", "@nuxtjs/google-fonts", "cookie-universal-nuxt"],

  googleFonts: {
    families: {
      Roboto: [400, 700],
      // Visitor site: serif headings, sans-serif UI
      Merriweather: { wght: [400, 700, 900], ital: [400] },
      "Source+Sans+3": [400, 500, 600, 700],
    },
    display: "swap",
  },

  axios: {
    headers: {
      common: {
        "X-API-KEY": process.env.NUXT_ENV_API_KEY,
      },
    },
    // Dynamically set the baseURL using environment variables
    baseURL:
      process.env.NODE_ENV === "production"
        ? process.env.PROD_SERVER_BASE_URL
        : process.env.NODE_ENV === "staging"
        ? process.env.STAGE_SERVER_BASE_URL
        : process.env.DEV_SERVER_BASE_URL,
  },

  vuetify: {
    customVariables: ["~/assets/variables.scss"],
    treeShake: true,
    theme: {
      light: true,
      themes: {
        dark: {
          background: "#143349",
          primary: "#FFDE03",
          secondary: "#0336FF",
          accent: "#FF0266",
        },
        light: {
          background: "#143349",
          primarypink: "#FF385C",
          primaryblue: "#0336FF",
          primaryblack: "#000000",
          primaryorange: "#FFA500",
          primarywhite: colors.grey.lighten5,
          warning: colors.red.base,
          // info: colors.teal.lighten1,
          info: "#FF385C",
        },
      },
    },
    icons: {
      iconfont: "mdi",
    },
  },

  build: {
    extend(config, ctx) {
      config.resolve.extensions.push(".mjs");
      config.module.rules.push({
        test: /\.mjs$/,
        include: /node_modules/,
        type: "javascript/auto",
      });
    },
  },

  // Adding the authentication middleware
  router: {
    middleware: ["auth", "secureCookies"], // Ensure the 'auth.js' middleware file exists in the middleware directory
  },
};
