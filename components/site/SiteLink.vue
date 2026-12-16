<script>
// A NuxtLink for pages on this site, a plain <a> for outside addresses (http, https, mailto; web
// addresses open in a new tab),
// so menu items in content/navigation.json can point anywhere. Other attributes and classes pass through.
export default {
  name: "SiteLink",
  functional: true,
  props: { to: { type: String, required: true } },
  render(h, { props, data, children }) {
    if (/^(https?:|mailto:)/.test(props.to)) {
      const { activeClass, exactActiveClass, ...attrs } = data.attrs || {};
      if (props.to.startsWith("mailto:")) return h("a", { ...data, attrs: { ...attrs, href: props.to } }, children);
      // Other websites open in a new tab, so visitors keep their place on this site.
      const note = h("span", { class: "visually-hidden" }, " (opens in a new tab)");
      return h("a", { ...data, attrs: { target: "_blank", rel: "noopener", ...attrs, href: props.to } }, [...(children || []), note]);
    }
    return h("NuxtLink", { ...data, props: { to: props.to, ...(data.attrs || {}) } }, children);
  },
};
</script>
