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
  const card = element("article", "", "card");
  const heading = element("h3", poll.question);
  const total = poll.counts.reduce((sum, count) => sum + count, 0);
  const choices = element("div", "");
  const message = element("p", "");
  message.setAttribute("role", "status");
  poll.options.forEach((option, index) => {
    const percent = total ? Math.round(poll.counts[index] / total * 100) : 0;
    const button = element("button", "", "option");
    button.type = "button";
    button.style.setProperty("--share", percent + "%");
    button.disabled = poll.selected !== null;
    if (poll.selected === index) button.classList.add("chosen");
    const label = poll.selected === index ? option + " (your vote)" : option;
    button.append(element("span", label), element("span", percent + "%"));
    button.addEventListener("click", async () => {
      for (const choice of choices.children) choice.disabled = true;
      try {
        const updated = await request("/polls/" + poll.id + "/votes", { option: index });
        const next = pollCard(updated);
        card.replaceWith(next);
        next.querySelector("h3").focus();
      } catch (error) {
        message.textContent = error.message;
        for (const choice of choices.children) choice.disabled = false;
      }
    });
    choices.append(button);
  });
  heading.tabIndex = -1;
  card.append(heading, choices, element("p", total + (total === 1 ? " vote" : " votes"), "count"), message);
  return card;
}

async function load() {
  try {
    const polls = await request("/polls");
    const featuredPoll = polls.find(poll => poll.id === "campus-hours") ?? polls[0];
    if (featuredPoll) featured.replaceChildren(pollCard(featuredPoll));
    const otherPolls = polls.filter(poll => poll !== featuredPoll);
    list.replaceChildren(...otherPolls.map(pollCard));
    empty.hidden = otherPolls.length > 0;
    status.textContent = polls.length ? "" : "No polls yet.";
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

load();
