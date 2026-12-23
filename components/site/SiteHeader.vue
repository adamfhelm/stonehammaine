<template>
  <header class="site-header">
    <div class="site-header__inner">
      <NuxtLink to="/" class="site-header__logo" aria-label="Stoneham, Maine home">
        <SiteLogo />
      </NuxtLink>

      <!-- Desktop navigation: disclosure buttons, not ARIA menus, so links behave normally -->
      <nav class="site-nav" aria-label="Main">
        <ul class="site-nav__list" @keydown.esc="closeAll(true)">
          <li
            v-for="(item, i) in navigation"
            :key="item.label"
            class="site-nav__item"
            @mouseenter="hoverOpen(i)"
            @mouseleave="hoverClose(i)"
            @focusout="onFocusOut($event, i)"
          >
            <template v-if="item.children">
              <button
                :ref="'trigger' + i"
                type="button"
                class="site-nav__link site-nav__trigger"
                :class="{ 'is-active': isSectionActive(item) }"
                :aria-expanded="openIndex === i ? 'true' : 'false'"
                :aria-controls="'nav-panel-' + i"
                @click="toggle(i)"
                @keydown.down.prevent="openAndFocusFirst(i)"
              >
                {{ item.label }}
                <SiteIcon name="chevron-down" :size="16" :stroke-width="2" class="site-nav__chevron" />
              </button>
              <ul v-show="openIndex === i" :id="'nav-panel-' + i" :ref="'panel' + i" class="site-nav__panel">
                <li v-for="child in item.children" :key="child.href">
                  <NuxtLink :to="child.href" class="site-nav__panel-link" exact-active-class="is-current">
                    {{ child.label }}
                  </NuxtLink>
                </li>
              </ul>
            </template>
            <SiteLink v-else :to="item.href" class="site-nav__link" active-class="is-active">
              {{ item.label }}
            </SiteLink>
          </li>
        </ul>
      </nav>

      <div class="site-header__actions">
        <HeaderWeather />
        <NuxtLink to="/search" class="icon-button site-header__search" aria-label="Search">
          <SiteIcon name="search" :size="22" :stroke-width="2" />
        </NuxtLink>
        <button
          ref="menuButton"
          type="button"
          class="icon-button site-header__menu-button"
          aria-controls="mobile-menu"
          :aria-expanded="mobileOpen ? 'true' : 'false'"
          aria-label="Open menu"
          @click="openMobile"
        >
          <SiteIcon name="menu" :size="24" :stroke-width="2" />
        </button>
      </div>
    </div>

    <!-- Mobile slide-out panel -->
    <transition name="fade">
      <div v-if="mobileOpen" class="mobile-menu__backdrop" @click="closeMobile" />
    </transition>
    <transition name="slide">
      <div
        v-if="mobileOpen"
        id="mobile-menu"
        ref="mobilePanel"
        class="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        @keydown.esc="closeMobile"
        @keydown.tab="trapFocus"
      >
        <div class="mobile-menu__top">
          <span class="mobile-menu__title">Menu</span>
          <button ref="mobileClose" type="button" class="icon-button" aria-label="Close menu" @click="closeMobile">
            <SiteIcon name="x" :size="24" :stroke-width="2" />
          </button>
        </div>
        <nav aria-label="Main">
          <ul class="mobile-menu__list">
            <li v-for="item in navigation" :key="item.label">
              <SiteLink :to="item.href" class="mobile-menu__link">{{ item.label }}</SiteLink>
              <ul v-if="item.children" class="mobile-menu__sub">
                <li v-for="child in item.children.filter((c) => c.href !== item.href)" :key="child.href">
                  <NuxtLink :to="child.href" class="mobile-menu__sublink">{{ child.label }}</NuxtLink>
                </li>
              </ul>
            </li>
            <li>
              <NuxtLink to="/search" class="mobile-menu__link">Search</NuxtLink>
            </li>
          </ul>
        </nav>
      </div>
    </transition>
  </header>
</template>

<script>
import SiteLogo from "./SiteLogo.vue";
import SiteIcon from "./SiteIcon.vue";
import SiteLink from "./SiteLink.vue";
import HeaderWeather from "./HeaderWeather.vue";
import { navigation, normalizePath } from "~/utils/content";

export default {
  name: "SiteHeader",
  components: { SiteLogo, SiteIcon, SiteLink, HeaderWeather },
  data() {
    return { navigation, openIndex: null, openedByHover: null, mobileOpen: false, hoverTimer: null };
  },
  watch: {
    $route() {
      this.openIndex = null;
      if (this.mobileOpen) this.closeMobile(false);
    },
  },
  mounted() {
    document.addEventListener("click", this.onDocumentClick);
    this.canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  },
  beforeDestroy() {
    document.removeEventListener("click", this.onDocumentClick);
    document.documentElement.classList.remove("no-scroll");
    clearTimeout(this.hoverTimer);
  },
  methods: {
    isSectionActive(item) {
      const path = normalizePath(this.$route.path);
      // Compare paths only: a menu link may carry a query, like /explore?category=scenic.
      return item.children.some((c) => {
        const href = c.href.split("?")[0];
        return path === href || path.startsWith(href + "/");
      });
    },
    toggle(i) {
      // With a mouse, pointing at the menu already opened it: the click that follows should keep it
      // open, not close it again. A second click closes it.
      if (this.openedByHover === i && this.openIndex === i) {
        this.openedByHover = null;
        return;
      }
      this.openedByHover = null;
      this.openIndex = this.openIndex === i ? null : i;
    },
    hoverOpen(i) {
      if (!this.canHover || !this.navigation[i].children) return;
      clearTimeout(this.hoverTimer);
      if (this.openIndex !== i) this.openedByHover = i;
      this.openIndex = i;
    },
    hoverClose(i) {
      if (!this.canHover) return;
      clearTimeout(this.hoverTimer);
      this.hoverTimer = setTimeout(() => {
        if (this.openIndex === i) this.openIndex = null;
      }, 180);
    },
    openAndFocusFirst(i) {
      this.openIndex = i;
      this.$nextTick(() => {
        const panel = this.$refs["panel" + i] && this.$refs["panel" + i][0];
        const first = panel && panel.querySelector("a");
        if (first) first.focus();
      });
    },
    closeAll(returnFocus) {
      if (this.openIndex === null) return;
      const i = this.openIndex;
      this.openIndex = null;
      if (returnFocus) {
        const trigger = this.$refs["trigger" + i] && this.$refs["trigger" + i][0];
        if (trigger) trigger.focus();
      }
    },
    onFocusOut(event, i) {
      if (this.openIndex !== i) return;
      if (!event.currentTarget.contains(event.relatedTarget)) this.openIndex = null;
    },
    onDocumentClick(event) {
      if (this.openIndex !== null && !this.$el.querySelector(".site-nav").contains(event.target)) {
        this.openIndex = null;
      }
    },
    openMobile() {
      this.mobileOpen = true;
      document.documentElement.classList.add("no-scroll");
      this.$nextTick(() => this.$refs.mobileClose && this.$refs.mobileClose.focus());
    },
    closeMobile(returnFocus = true) {
      this.mobileOpen = false;
      document.documentElement.classList.remove("no-scroll");
      if (returnFocus) this.$nextTick(() => this.$refs.menuButton && this.$refs.menuButton.focus());
    },
    trapFocus(event) {
      const focusable = this.$refs.mobilePanel.querySelectorAll("a[href], button:not([disabled])");
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
  },
};
</script>

<style>
.site-header {
  position: sticky;
  top: 0;
  z-index: 50;
  border-bottom: 1px solid var(--line);
}
/* The frosted background sits on a layer behind the header, not on the header itself: a
   backdrop-filter on .site-header would confine the full-screen mobile menu (position: fixed)
   to the header's own 66px strip, leaving the menu items hidden under the page. */
.site-header::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: rgba(251, 250, 246, 0.97);
  backdrop-filter: saturate(1.2) blur(6px);
}
.site-header__inner {
  display: flex;
  align-items: center;
  gap: 24px;
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 0 28px;
  height: 78px;
}
.site-header__logo {
  display: block;
  height: 52px;
  flex-shrink: 0;
  border-radius: 6px;
}
.site-nav {
  margin-left: auto;
}
.site-nav__list {
  display: flex;
  align-items: center;
  gap: 4px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.site-nav__item {
  position: relative;
}
.site-nav__link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 10px 12px;
  border: 0;
  border-radius: 8px;
  background: none;
  font: 500 16px/1 var(--font-sans);
  color: var(--ink);
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
}
.site-nav__link:hover,
.site-nav__trigger[aria-expanded="true"] {
  color: var(--green);
  background: var(--green-tint);
}
.site-nav__link.is-active {
  color: var(--green);
  box-shadow: inset 0 -2px 0 var(--green);
  border-radius: 8px 8px 0 0;
}
.site-nav__chevron {
  transition: transform 0.15s ease;
}
.site-nav__trigger[aria-expanded="true"] .site-nav__chevron {
  transform: rotate(180deg);
}
.site-nav__panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  min-width: 220px;
  list-style: none;
  margin: 0;
  padding: 8px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(31, 36, 33, 0.14);
}
/* bridge the gap so the pointer can travel from button to panel */
.site-nav__panel::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: -8px;
  height: 8px;
}
.site-nav__panel-link {
  display: block;
  padding: 10px 12px;
  border-radius: 8px;
  font: 500 15px/1.3 var(--font-sans);
  color: var(--ink);
  text-decoration: none;
}
.site-nav__panel-link:hover {
  background: var(--green-tint);
  color: var(--green);
}
.site-nav__panel-link.is-current {
  color: var(--green);
  font-weight: 700;
}
.site-header__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}
.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 999px;
  background: none;
  color: var(--ink);
  cursor: pointer;
}
.icon-button:hover {
  background: var(--green-tint);
  color: var(--green);
}
.site-header__menu-button {
  display: none;
}

/* Mobile panel */
.mobile-menu__backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(20, 28, 22, 0.5);
}
.mobile-menu {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 100;
  width: min(360px, 88vw);
  overflow-y: auto;
  background: var(--paper);
  box-shadow: -12px 0 32px rgba(0, 0, 0, 0.2);
  padding: 12px 20px 32px;
}
.mobile-menu__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
}
.mobile-menu__title {
  font: 700 20px/1 var(--font-serif);
  color: var(--green);
}
.mobile-menu__list,
.mobile-menu__sub {
  list-style: none;
  margin: 0;
  padding: 0;
}
.mobile-menu__list > li {
  border-bottom: 1px solid var(--line);
  padding: 6px 0;
}
.mobile-menu__link {
  display: block;
  padding: 12px 4px;
  font: 700 18px/1.2 var(--font-serif);
  color: var(--ink);
  text-decoration: none;
}
.mobile-menu__sublink {
  display: block;
  padding: 9px 4px 9px 16px;
  font: 500 16px/1.2 var(--font-sans);
  color: var(--ink-soft);
  text-decoration: none;
}
.mobile-menu__link.nuxt-link-exact-active,
.mobile-menu__sublink.nuxt-link-exact-active {
  color: var(--green);
}
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.25s ease;
}
.slide-enter,
.slide-leave-to {
  transform: translateX(100%);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}
.fade-enter,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 1100px) {
  .site-nav {
    display: none;
  }
  .site-header__actions {
    margin-left: auto;
  }
  .site-header__menu-button {
    display: inline-flex;
  }
}
@media (max-width: 520px) {
  .site-header__inner {
    height: 66px;
    padding: 0 8px 0 14px;
    gap: 4px;
  }
  /* Shrink the logo on narrow phones so weather and the menu button always fit. */
  .site-header__logo {
    height: min(40px, calc((100vw - 140px) / 5.9));
  }
  .site-header__actions {
    gap: 0;
  }
  /* Search is in the slide-out menu on phones. */
  .site-header__search {
    display: none;
  }
}
</style>
