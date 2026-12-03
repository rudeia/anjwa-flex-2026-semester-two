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

function show(tab, { replace = false, scroll = true, target = tab.panel } = {}) {
  select(tab);
  const hash = "#" + target.id;
  if (location.hash !== hash) {
    if (replace) history.replaceState(null, "", hash);
    else history.pushState(null, "", hash);
  }
  if (scroll) scrollToTarget(tab, target);
}

function scrollToTarget(tab, target) {
  const section = tab === tabs[0] && target === tab.panel ? hero : target;
  section.scrollIntoView();
}

function destination(hash) {
  const target = document.getElementById(hash.slice(1));
  const tab = target && tabs.find((item) => item.panel.contains(target));
  return tab ? { tab, target } : null;
}

function restoreTab() {
  const item = destination(location.hash);
  select(item?.tab ?? tabs[0]);
  if (item) scrollToTarget(item.tab, item.target);
}

document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest("a[href^='#']");
  if (!link) return;
  if (link.classList.contains("skip")) {
    event.preventDefault();
    const active = tabs.find(({ panel }) => !panel.hidden);
    active.panel.focus({ preventScroll: true });
    active.panel.scrollIntoView();
    return;
  }
  const item = destination(link.hash);
  if (!item) return;
  event.preventDefault();
  const { tab, target } = item;
  show(tab, { target });
  if (link !== tab.link) {
    if (target !== tab.panel) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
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
