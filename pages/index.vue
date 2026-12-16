<template>
  <div class="home">
    <HomeHero :hero="site.hero" @play="videoOpen = true" />
    <FeatureCards :cards="features" />
    <div class="home__bottom">
      <UpcomingEvents :events="upcoming" />
      <PromoCard :promo="site.promo" />
    </div>
    <VideoModal :open="videoOpen" :videos="videos" @close="videoOpen = false" />
  </div>
</template>

<script>
import HomeHero from "~/components/site/HomeHero.vue";
import FeatureCards from "~/components/site/FeatureCards.vue";
import UpcomingEvents from "~/components/site/UpcomingEvents.vue";
import PromoCard from "~/components/site/PromoCard.vue";
import VideoModal from "~/components/site/VideoModal.vue";
import features from "~/content/features.json";
import { site, events, seoHead, mediaUrl, mediaSrcset } from "~/utils/content";
import { upcomingEvents, eventJsonLd } from "~/utils/events";

export default {
  name: "HomePage",
  components: { HomeHero, FeatureCards, UpcomingEvents, PromoCard, VideoModal },
  layout: "site",
  data() {
    return { site, features, videoOpen: false };
  },
  computed: {
    // The welcome video first, then any others from site.json's moreVideos (the player lists them all).
    videos() {
      const main = this.site.videoUrl ? [{ url: this.site.videoUrl, poster: this.site.videoPoster || "", title: this.site.videoTitle }] : [];
      return [...main, ...(this.site.moreVideos || [])];
    },
    upcoming() {
      return upcomingEvents(events, { limit: 3 });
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
    const hero = site.hero;
    const preload = { hid: "preload-hero", rel: "preload", as: "image", href: mediaUrl(hero.image), fetchpriority: "high" };
    if (hero.imageSrcset) {
      preload.imagesrcset = mediaSrcset(hero.imageSrcset);
      preload.imagesizes = "100vw";
    }
    head.link.push(preload);
    return head;
  },
};
</script>

<style>
.home__bottom {
  display: grid;
  grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr);
  gap: 32px;
  align-items: start;
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 44px 28px 0;
}
@media (max-width: 960px) {
  .home__bottom {
    grid-template-columns: 1fr;
    gap: 40px;
  }
}
@media (max-width: 600px) {
  .home__bottom {
    padding: 36px 16px 0;
  }
}
</style>
