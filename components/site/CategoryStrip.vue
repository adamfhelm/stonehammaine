<template>
  <nav class="category-strip" aria-label="Browse by category">
    <ul class="category-strip__list">
      <li v-for="item in items" :key="item.href" class="category-strip__item">
        <NuxtLink :to="item.href" class="category-strip__link">
          <SiteIcon :name="item.icon" :size="36" :stroke-width="1.5" class="category-strip__icon" />
          <span class="category-strip__label">{{ item.label }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>

<script>
import SiteIcon from "./SiteIcon.vue";

export default {
  name: "CategoryStrip",
  components: { SiteIcon },
  props: { items: { type: Array, required: true } },
};
</script>

<style>
.category-strip {
  background: var(--band);
  border-bottom: 1px solid var(--line);
}
.category-strip__list {
  display: flex;
  max-width: var(--max-wide);
  margin: 0 auto;
  padding: 18px 28px;
  list-style: none;
}
.category-strip__item {
  flex: 1 1 0;
  display: flex;
}
.category-strip__item + .category-strip__item {
  border-left: 1px solid var(--line-strong);
}
.category-strip__link {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin: 0 6px;
  padding: 12px 6px;
  border-radius: 10px;
  color: var(--ink);
  text-decoration: none;
  text-align: center;
}
.category-strip__icon {
  color: var(--green);
  transition: transform 0.2s ease;
}
.category-strip__label {
  font: 500 16px/1.2 var(--font-sans);
}
.category-strip__link:hover {
  background: var(--green-tint);
}
.category-strip__link:hover .category-strip__icon {
  transform: translateY(-2px);
}
.category-strip__link:hover .category-strip__label {
  color: var(--green);
}
@media (max-width: 860px) {
  .category-strip__list {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px;
    padding: 12px;
  }
  .category-strip__item + .category-strip__item {
    border-left: 0;
  }
  .category-strip__link {
    margin: 0;
    padding: 12px 2px;
    gap: 8px;
  }
  .category-strip__label {
    font-size: 14px;
  }
}
</style>
