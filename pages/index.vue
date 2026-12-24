<template>
  <div class="home">
    <HomeHero :hero="site.hero" />
    <FeatureCards :cards="features" />
    <!-- The Explore & Engage page's map (content/pages.json, /explore), under the pillar cards. -->
    <section v-if="explore.map" id="explore-map" class="home__map" aria-label="Explore the map">
      <ExploreMap :config="explore.map" :intro="explore.mapIntro || explore.intro" />
    </section>
    <!-- The one place events appear on the home page: the next few, special one-time events first,
         with the full calendar a click away. -->
    <div class="home__bottom">
      <UpcomingEvents
        :events="upcoming"
        columns
        :more-label="moreLabel"
      />
    </div>
  </div>
</template>

<script>
import HomeHero from "~/components/site/HomeHero.vue";
import FeatureCards from "~/components/site/FeatureCards.vue";
import UpcomingEvents from "~/components/site/UpcomingEvents.vue";
import ExploreMap from "~/components/site/ExploreMap.vue";
import features from "~/content/features.json";
import { site, pages, events, seoHead, mediaUrl, mediaSrcset, heroCarousel } from "~/utils/content";
import { upcomingEvents, eventJsonLd } from "~/utils/events";

export default {
  name: "HomePage",
  components: { HomeHero, FeatureCards, ExploreMap, UpcomingEvents },
  layout: "site",
  data() {
    return { site, features, events, explore: pages["/explore"] || {} };
  },
  computed: {
    upcoming() {
      return upcomingEvents(events, { limit: 6, oneOffFirst: true });
    },
    moreLabel() {
      const all = upcomingEvents(events).length;
      return all > this.upcoming.length ? `See all ${all} events` : "Open the events calendar";
    },
  },
  head() {
    const head = seoHead({ path: "/" });
    const ld = [
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: site.name,
        url: site.url,
        description: site.description,
      },
      // Placeholder events are left out so search engines never index sample data.
      ...this.upcoming.filter((e) => !e.placeholder).map((e) => eventJsonLd(e, site.url)),
    ];
    head.script = [{ hid: "ld-home", type: "application/ld+json", json: ld }];
    // Only the first slide of this season's slideshow is needed straight away; the rest load later.
    const first = heroCarousel(site.hero).slides[0];
    const preload = { hid: "preload-hero", rel: "preload", as: "image", href: mediaUrl(first.image), fetchpriority: "high" };
    if (first.srcset) {
      preload.imagesrcset = mediaSrcset(first.srcset);
      preload.imagesizes = "100vw";
    }
    head.link.push(preload);
    return head;
  },
};
</script>

<style>
.home__map {
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 44px 28px 0;
  scroll-margin-top: 80px;
}
@media (max-width: 600px) {
  .home__map {
    padding: 36px 16px 0;
  }
}
.home__bottom {
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 56px 28px 0;
}
@media (max-width: 600px) {
  .home__bottom {
    padding: 36px 16px 0;
  }
}
</style>
