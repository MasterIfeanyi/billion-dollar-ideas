const loginPanel = document.querySelector("#login-panel");
const adminPanel = document.querySelector("#admin-panel");
const loginForm = document.querySelector("#login-form");
const projectForm = document.querySelector("#project-form");
const loginMessage = document.querySelector("#login-message");
const saveMessage = document.querySelector("#save-message");
const projectList = document.querySelector("#admin-project-list");
let projects = [];

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Something went wrong.");
  return result;
}

function showAdmin() {
  loginPanel.hidden = true;
  adminPanel.hidden = false;
  loadProjects();
}

function renderAdminProjects() {
  projectList.innerHTML = projects.map((project, index) => `
    <div class="admin-project-row">
      <div><strong>${escapeHtml(project.title)}</strong><small>${escapeHtml(project.tag)} · ${escapeHtml(project.url)}</small></div>
      <button class="delete-button" type="button" data-index="${index}">Remove</button>
    </div>
  `).join("") || '<p class="empty-state">No projects added yet.</p>';
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

async function loadProjects() {
  projects = await api("/api/projects");
  renderAdminProjects();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "";
  try {
    await api("/api/login", { method: "POST", body: JSON.stringify({ password: loginForm.password.value }) });
    loginForm.reset();
    showAdmin();
  } catch (error) {
    loginMessage.textContent = error.message;
  }
});

projectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveMessage.textContent = "";
  const project = {
    title: projectForm.title.value.trim(),
    url: projectForm.url.value.trim(),
    tag: projectForm.tag.value.trim()
  };
  try {
    projects.push(project);
    await api("/api/projects", { method: "PUT", body: JSON.stringify(projects) });
    projectForm.reset();
    saveMessage.textContent = "Project saved.";
    renderAdminProjects();
  } catch (error) {
    projects.pop();
    saveMessage.textContent = error.message;
  }
});

projectList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-index]");
  if (!button) return;
  const index = Number(button.dataset.index);
  const removed = projects.splice(index, 1)[0];
  try {
    await api("/api/projects", { method: "PUT", body: JSON.stringify(projects) });
    renderAdminProjects();
  } catch (error) {
    projects.splice(index, 0, removed);
    saveMessage.textContent = error.message;
    renderAdminProjects();
  }
});

document.querySelector("#logout-button").addEventListener("click", async () => {
  await api("/api/logout", { method: "POST", body: "{}" });
  adminPanel.hidden = true;
  loginPanel.hidden = false;
});

api("/api/session").then((session) => {
  if (session.authenticated) showAdmin();
});
