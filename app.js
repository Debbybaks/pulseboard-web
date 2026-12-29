import { apiBase } from "./config.js";

const list = document.querySelector("#poll-list");
const featured = document.querySelector("#featured-poll");
const empty = document.querySelector("#empty-polls");
const status = document.querySelector("#status");
const form = document.querySelector("#poll-form");
const formStatus = document.querySelector("#form-status");
let voter = crypto.randomUUID();
try {
  voter = localStorage.getItem("pulseboard-voter") ?? voter;
  localStorage.setItem("pulseboard-voter", voter);
} catch {
  // Private browsing may block storage.
}

const history = document.querySelector("#vote-history");
const emptyHistory = document.querySelector("#vote-history-empty");
const myVotes = new Map();

function addToHistory(poll) {
  if (poll.selected === null) return;
  myVotes.set(poll.id, poll);
  history.replaceChildren(...Array.from(myVotes.values(), item => {
    const row = element("li", "");
    const link = element("a", item.question);
    link.href = "#poll-" + item.id;
    row.append(link, element("span", " · " + item.options[item.selected]));
    return row;
  }));
  emptyHistory.hidden = myVotes.size > 0;
}

const profile = document.querySelector("#profile-dialog");
const profileForm = document.querySelector("#profile-form");
const profileStatus = document.querySelector("#profile-status");
const signOut = document.querySelector("#sign-out");
const memberStatus = document.querySelector("#member-status");
const profileKey = "pulseboard-profile-v1";
let member = { name: "", campus: "" };
try {
  const saved = JSON.parse(localStorage.getItem(profileKey) ?? "null");
  if (saved && typeof saved.name === "string" && typeof saved.campus === "string") member = saved;
  else member.name = localStorage.getItem("pulseboard-name") ?? "";
} catch { }

function refreshProfile() {
  for (const link of document.querySelectorAll(".profile-link")) link.textContent = member.name ? "My profile" : "Sign in";
  profileForm.elements.name.value = member.name;
  profileForm.elements.campus.value = member.campus;
  document.querySelector("#member-name").textContent = member.name;
  const school = document.querySelector("#member-campus");
  school.textContent = member.campus;
  school.hidden = !member.campus;
  document.querySelector("#member-avatar").textContent = member.name.trim().split(/\s+/).slice(0, 2)
    .map(part => Array.from(part)[0] ?? "").join("").toLocaleUpperCase();
}

function openProfileEditor() {
  refreshProfile();
  document.querySelector("#profile-heading").textContent = member.name ? "Edit voting profile" : "Set up your voting profile";
  profileForm.querySelector('button[type="submit"]').textContent = member.name ? "Save changes" : "Continue";
  profileStatus.textContent = "";
  profile.showModal();
}

for (const link of document.querySelectorAll(".profile-link")) {
  link.addEventListener("click", () => {
    if (member.name) location.hash = "profile";
    else openProfileEditor();
  });
}
document.querySelector("#edit-profile").addEventListener("click", openProfileEditor);
document.querySelector("#close-profile").addEventListener("click", () => profile.close());
profileForm.addEventListener("submit", event => {
  event.preventDefault();
  const name = profileForm.elements.name.value.trim();
  if (!name) { profileStatus.textContent = "Enter a display name."; return; }
  const next = { name, campus: profileForm.elements.campus.value.trim() };
  try {
    localStorage.setItem(profileKey, JSON.stringify(next));
    member = next;
    refreshProfile();
    profile.close();
    if (location.hash !== "#profile") location.hash = "profile";
  } catch {
    profileStatus.textContent = "This browser blocked storage.";
  }
});
signOut.addEventListener("click", () => {
  try {
    localStorage.removeItem("pulseboard-name");
    localStorage.removeItem(profileKey);
    member = { name: "", campus: "" };
    refreshProfile();
    location.hash = "";
  } catch {
    memberStatus.textContent = "Could not sign out. Try again.";
  }
});
refreshProfile();

async function request(path, data) {
  const response = await fetch(apiBase + path, {
    method: data ? "POST" : "GET",
    headers: data ? { "X-Voter": voter, "Content-Type": "application/json" } : { "X-Voter": voter },
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Request failed.");
  return body;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function pollCard(poll) {
  const card = element("article", "", "card poll-card");
  card.id = "poll-" + poll.id;
  const heading = element("h3", poll.question);
  heading.tabIndex = -1;
  const total = poll.counts.reduce((sum, count) => sum + count, 0);
  const choices = element("fieldset", "", "choices");
  const legend = element("legend", "Choose one option");
  choices.append(legend);
  const results = element("div", "", "poll-results");
  results.id = card.id + "-results";
  results.hidden = poll.selected === null;
  const message = element("p", "");
  message.setAttribute("role", "status");
  const choiceForm = element("form", "");
  const vote = element("button", "Cast my vote", "button primary vote-button");
  vote.type = "submit";
  vote.disabled = true;
  poll.options.forEach((option, index) => {
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "option";
    input.value = String(index);
    const label = element("label", "", "poll-choice");
    label.append(input, element("span", option));
    choices.append(label);
    const percent = total ? Math.round(poll.counts[index] / total * 100) : 0;
    const row = element("div", "", "result-row");
    row.style.setProperty("--share", percent + "%");
    row.append(element("span", option + (poll.selected === index ? " · Your vote" : "")), element("strong", percent + "%"));
    results.append(row);
  });

  choiceForm.hidden = poll.selected !== null;
  choiceForm.append(choices, vote);
  choiceForm.addEventListener("change", () => { vote.disabled = false; });
  choiceForm.addEventListener("submit", async event => {
    event.preventDefault();
    const option = new FormData(choiceForm).get("option");
    if (option === null) return;
    choices.disabled = true;
    vote.disabled = true;
    message.textContent = "Saving your vote…";
    try {
      const updated = await request("/polls/" + poll.id + "/votes", { option: Number(option) });
      addToHistory(updated);
      const next = pollCard(updated);
      card.replaceWith(next);
      next.querySelector("h3").focus();
    } catch (error) {
      message.textContent = error.message;
      choices.disabled = false;
      vote.disabled = false;
    }
  });

  const toolbar = element("div", "", "poll-toolbar");
  const toggle = element("button", results.hidden ? "View results" : "Hide results", "button secondary");
  toggle.type = "button";
  toggle.setAttribute("aria-controls", results.id);
  toggle.setAttribute("aria-expanded", String(!results.hidden));
  toggle.addEventListener("click", () => {
    results.hidden = !results.hidden;
    toggle.textContent = results.hidden ? "View results" : "Hide results";
    toggle.setAttribute("aria-expanded", String(!results.hidden));
  });
  const share = element("button", "Share poll", "button secondary");
  share.type = "button";
  share.addEventListener("click", async () => {
    const url = new URL(location.pathname, location.origin);
    url.hash = card.id;
    try {
      if (navigator.share) await navigator.share({ title: poll.question, url: url.href });
      else {
        await navigator.clipboard.writeText(url.href);
        message.textContent = "Poll link copied.";
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        message.replaceChildren(element("span", "Copy this link: "));
        const link = element("a", url.href);
        link.href = url.href;
        message.append(link);
      }
    }
  });
  toolbar.append(element("p", total + (total === 1 ? " vote" : " votes"), "count"), toggle, share);
  card.append(heading, choiceForm, results, toolbar, message);
  return card;
}

const pages = Array.from(document.querySelectorAll("[data-page]"));
function showPage(focus = false) {
  const target = location.hash.slice(1);
  const page = target === "profile" && !member.name ? "home" : target.startsWith("poll-") ? "polls"
    : pages.some(item => item.dataset.page === target) ? target : "home";
  for (const item of pages) item.hidden = item.dataset.page !== page;
  for (const link of document.querySelectorAll("nav a[href^='#']")) {
    if (link.hash === "#" + page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const deepLink = document.getElementById(target);
  if (target.startsWith("poll-") && deepLink) {
    deepLink.scrollIntoView();
    if (focus) deepLink.querySelector("h3")?.focus({ preventScroll: true });
  } else if (focus) {
    window.scrollTo(0, 0);
    pages.find(item => item.dataset.page === page)?.querySelector("h1, h2")?.focus({ preventScroll: true });
  }
  if (page === "polls" || page === "my-votes" || page === "profile") void load();
}
window.addEventListener("hashchange", () => showPage(true));

async function load() {
  try {
    const polls = await request("/polls");
    myVotes.clear();
    history.replaceChildren();
    emptyHistory.hidden = false;
    polls.forEach(addToHistory);
    document.querySelector("#member-vote-count").textContent = String(myVotes.size);
    const featuredPoll = polls.find(poll => poll.id === "campus-hours") ?? polls[0];
    if (featuredPoll) featured.replaceChildren(pollCard(featuredPoll));
    const otherPolls = polls.filter(poll => poll !== featuredPoll);
    list.replaceChildren(...otherPolls.map(pollCard));
    empty.hidden = otherPolls.length > 0;
    status.textContent = polls.length ? "" : "No polls yet.";
    if (location.hash.startsWith("#poll-")) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch {
    status.textContent = "Polls are unavailable. Refresh to try again.";
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const data = new FormData(form);
  const button = form.querySelector("button");
  button.disabled = true;
  formStatus.textContent = "Publishing…";
  try {
    const poll = await request("/polls", {
      question: data.get("question"),
      options: data.getAll("option").map(option => option.trim()).filter(Boolean),
    });
    list.prepend(pollCard(poll));
    empty.hidden = true;
    status.textContent = "";
    form.reset();
    formStatus.textContent = "Poll published.";
  } catch (error) {
    formStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

showPage();
