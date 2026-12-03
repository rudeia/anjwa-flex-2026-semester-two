const tabList = document.querySelector(".nav");
const hero = document.querySelector(".hero");
const tabs = Array.from(tabList.querySelectorAll("a[href^='#']"), (link) => {
  const panel = document.getElementById(link.hash.slice(1));
  link.id = "tab-" + panel.id;
  link.setAttribute("role", "tab");
  link.setAttribute("aria-controls", panel.id);
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", link.id);
  panel.tabIndex = 0;
  return { link, panel };
});

tabList.setAttribute("role", "tablist");

function select(tab) {
  hero.hidden = tab !== tabs[0];
  for (const item of tabs) {
    const active = item === tab;
    item.link.setAttribute("aria-selected", String(active));
    item.link.tabIndex = active ? 0 : -1;
    item.panel.hidden = !active;
  }
}

function show(tab, { replace = false, scroll = true } = {}) {
  select(tab);
  if (location.hash !== tab.link.hash) {
    if (replace) history.replaceState(null, "", tab.link.hash);
    else history.pushState(null, "", tab.link.hash);
  }
  if (scroll) scrollToTab(tab);
}

function scrollToTab(tab) {
  const section = tab === tabs[0] ? hero : tab.panel;
  section.scrollIntoView();
}

function restoreTab() {
  const tab = tabs.find(({ link }) => link.hash === location.hash);
  select(tab ?? tabs[0]);
  if (tab) scrollToTab(tab);
}

document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest("a[href^='#']");
  if (!link) return;
  const tab = tabs.find((item) => item.link.hash === link.hash);
  if (!tab) return;
  event.preventDefault();
  show(tab);
  if (link !== tab.link) tab.panel.focus({ preventScroll: true });
});

tabList.addEventListener("keydown", (event) => {
  const index = tabs.findIndex(({ link }) => link === event.target);
  if (index === -1 || event.metaKey || event.ctrlKey || event.altKey) return;
  let next;
  switch (event.key) {
    case "ArrowRight": next = (index + 1) % tabs.length; break;
    case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
    case "Home": next = 0; break;
    case "End": next = tabs.length - 1; break;
    case " ":
      event.preventDefault();
      show(tabs[index]);
      return;
    default: return;
  }
  event.preventDefault();
  show(tabs[next], { replace: true, scroll: false });
  tabs[next].link.focus();
});

window.addEventListener("hashchange", restoreTab);
restoreTab();
