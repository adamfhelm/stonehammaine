<template>
  <span class="sample-tag" title="Placeholder content, not a real listing">Sample</span>
</template>

<script>
export default { name: "SampleTag" };
</script>

<style>
.sample-tag {
  display: inline-block;
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--brass-tint);
  color: #5c4b2c;
  font: 600 12px/1.4 var(--font-sans);
  letter-spacing: 0.02em;
  vertical-align: middle;
}
</style>
