<template>
  <footer class="site-footer">
    <div class="site-footer__inner">
      <div class="site-footer__brand">
        <NuxtLink to="/" class="site-footer__logo" aria-label="Stoneham, Maine home">
          <SiteLogo light />
        </NuxtLink>
        <p>{{ site.footer.about }}</p>
      </div>

      <nav class="site-footer__links" aria-label="Footer">
        <div v-for="group in groups" :key="group.label">
          <h2 class="site-footer__heading">{{ group.label }}</h2>
          <ul>
            <li v-for="link in group.links" :key="link.href">
              <SiteLink :to="link.href">{{ link.label }}</SiteLink>
            </li>
          </ul>
        </div>
      </nav>

      <div class="site-footer__signup">
        <h2 class="site-footer__heading">Stay in the loop</h2>
        <p>Seasonal news and upcoming events, now and then.</p>
        <form class="signup" novalidate @submit.prevent="submit">
          <label for="footer-email" class="visually-hidden">Email address</label>
          <input
            id="footer-email"
            v-model="email"
            type="email"
            name="email"
            autocomplete="email"
            placeholder="you@example.com"
            aria-describedby="footer-signup-status"
          />
          <button type="submit" class="btn btn--light">Sign up</button>
        </form>
        <p id="footer-signup-status" class="signup__status" aria-live="polite">{{ status }}</p>
        <p class="site-footer__contact">
          <SiteIcon name="mail" :size="18" />
          <a :href="'mailto:' + site.footer.contactEmail">Contact</a>
        </p>
      </div>
    </div>
    <div class="site-footer__bottom">
      <p>{{ site.footer.copyright }}</p>
      <p>Preview: items marked “Sample” are placeholders.</p>
    </div>
  </footer>
</template>

<script>
import SiteLogo from "./SiteLogo.vue";
import SiteIcon from "./SiteIcon.vue";
import SiteLink from "./SiteLink.vue";
import { site, navigation } from "~/utils/content";

export default {
  name: "SiteFooter",
  components: { SiteLogo, SiteIcon, SiteLink },
  data() {
    return { site, email: "", status: "" };
  },
  computed: {
    groups() {
      const withChildren = navigation.filter((n) => n.children);
      const flat = navigation.filter((n) => !n.children).map((n) => ({ label: n.label, href: n.href }));
      return [
        ...withChildren.map((n) => ({ label: n.label, links: n.children })),
        { label: "More", links: [...flat, { label: "Search", href: "/search" }] },
      ];
    },
  },
  methods: {
    submit() {
      // Placeholder: not connected to a mailing list yet.
      this.status = /\S+@\S+\.\S+/.test(this.email)
        ? "Thanks! Sign-up isn't connected yet, so nothing was sent."
        : "Please enter a valid email address.";
    },
  },
};
</script>

<style>
.site-footer {
  margin-top: 72px;
  background: var(--green-deep);
  color: #e9e7dd;
}
.site-footer__inner {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 2fr) minmax(0, 1.1fr);
  gap: 48px;
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 56px 28px 40px;
}
.site-footer__logo {
  display: block;
  height: 50px;
  margin-bottom: 18px;
  border-radius: 6px;
}
.site-footer p {
  margin: 0 0 12px;
  font: 400 15px/1.6 var(--font-sans);
}
.site-footer__links {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px;
}
.site-footer__heading {
  margin: 0 0 12px;
  font: var(--type-subhead);
  color: #fff;
}
.site-footer ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.site-footer li {
  margin: 0 0 8px;
}
.site-footer a {
  color: #fff;
  font: 400 15px/1.4 var(--font-sans);
  text-decoration: none;
}
.site-footer a:hover {
  text-decoration: underline;
}
.signup {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
.signup input {
  flex: 1;
  min-width: 0;
  height: 44px;
  padding: 0 16px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  font: 400 15px/1 var(--font-sans);
}
.signup input::placeholder {
  color: var(--sage-light);
}
.signup__status {
  min-height: 1.6em;
  font-size: 14px !important;
}
.site-footer__contact {
  display: flex;
  align-items: center;
  gap: 8px;
}
.site-footer__bottom {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 24px;
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 20px 28px 28px;
  border-top: 1px solid rgba(255, 255, 255, 0.18);
}
.site-footer__bottom p {
  margin: 0;
  font-size: 14px;
  color: var(--sage-light);
}
@media (max-width: 1024px) {
  .site-footer__inner {
    grid-template-columns: 1fr 1fr;
  }
  .site-footer__links {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}
@media (max-width: 640px) {
  .site-footer__inner {
    grid-template-columns: 1fr;
    gap: 36px;
  }
  .site-footer__links {
    grid-row: auto;
    grid-template-columns: 1fr 1fr;
  }
}
</style>
